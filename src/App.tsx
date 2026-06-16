import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, Model, FileAttachment } from './types';
import { streamChat } from './api/deepseek';
import { search, formatResults } from './api/tavily';
import { describeImage, formatImageContext, type ImageResult } from './api/glm';
import {
  extractPaths,
  basename,
  formatFileContext,
  mergePaths,
} from './api/attachments';
import {
  shouldCompact,
  messagesToCompact,
  renderTranscript,
  buildApiMessages,
  summarize,
} from './api/summarize';
import {
  type Conversation,
  createConversation,
  updateConversationMessages,
  upsertConversation,
  removeConversation,
  messagesBefore,
  sortByRecent,
  deriveTitle,
  genId,
} from './conversations';
import { conversationToMarkdown } from './api/export';
import { presetPrompt } from './presets';
import Sidebar from './components/Sidebar';
import MessageList from './components/MessageList';
import InputBar from './components/InputBar';
import SettingsModal from './components/SettingsModal';

export default function App() {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // 当前会话的压缩摘要（与 activeId 同步）
  const [summary, setSummary] = useState<string | undefined>();
  const [compactedUpToId, setCompactedUpToId] = useState<string | undefined>();
  const [model, setModel] = useState<Model>('deepseek-v4-flash');
  const [thinking, setThinking] = useState(false);
  const [web, setWeb] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [tavilyKey, setTavilyKey] = useState('');
  const [zhipuKey, setZhipuKey] = useState('');
  const [compactThreshold, setCompactThreshold] = useState(20);
  const [keepRecent, setKeepRecent] = useState(6);
  const [presetId, setPresetId] = useState('none');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // 启动：读取 Key 与已保存的会话
  useEffect(() => {
    window.api?.getApiKey().then((key) => setApiKey(key));
    window.api?.getTavilyApiKey().then((key) => setTavilyKey(key));
    window.api?.getZhipuApiKey().then((key) => setZhipuKey(key));
    window.api?.getCompact().then((c) => {
      setCompactThreshold(c.compactThreshold);
      setKeepRecent(c.keepRecent);
    });
    window.api?.getPresetId().then((id) => setPresetId(id));
    window.api?.getConversations().then((list) => {
      const loaded = (list as Conversation[]) ?? [];
      setConvs(loaded);
      const recent = sortByRecent(loaded)[0];
      if (recent) {
        setActiveId(recent.id);
        setMessages(recent.messages);
        setSummary(recent.summary);
        setCompactedUpToId(recent.compactedUpToId);
      } else {
        const fresh = createConversation();
        setActiveId(fresh.id);
      }
    });
  }, []);

  // 持久化会话列表
  const persist = useCallback((list: Conversation[]) => {
    window.api?.saveConversations(list);
  }, []);

  // 把当前 messages 同步进会话列表并落盘（空会话不落盘）
  const syncActive = useCallback(
    (
      msgs: ChatMessage[],
      compaction?: { summary?: string; compactedUpToId?: string }
    ) => {
      if (msgs.length === 0) return;
      setConvs((prev) => {
        const existing =
          prev.find((c) => c.id === activeId) ?? {
            ...createConversation(),
            id: activeId || genId(),
          };
        let updated = updateConversationMessages(existing, msgs);
        if (compaction) {
          updated = {
            ...updated,
            summary: compaction.summary,
            compactedUpToId: compaction.compactedUpToId,
          };
        }
        const next = upsertConversation(prev, updated);
        persist(next);
        return next;
      });
    },
    [activeId, persist]
  );

  const saveSettings = useCallback(
    async (
      deepseek: string,
      tavily: string,
      zhipu: string,
      threshold: number,
      keep: number
    ) => {
      await window.api?.setApiKey(deepseek);
      await window.api?.setTavilyApiKey(tavily);
      await window.api?.setZhipuApiKey(zhipu);
      await window.api?.setCompact(threshold, keep);
      setApiKey(deepseek);
      setTavilyKey(tavily);
      setZhipuKey(zhipu);
      setCompactThreshold(threshold);
      setKeepRecent(keep);
      setSettingsOpen(false);
    },
    []
  );

  const handleWebChange = useCallback(
    (v: boolean) => {
      if (v && !tavilyKey) {
        setSettingsOpen(true);
        return;
      }
      setWeb(v);
    },
    [tavilyKey]
  );

  // 新建对话：开一个空会话（暂不落盘，发首条消息后才存）
  const handleNewChat = useCallback(() => {
    if (sending) abortRef.current?.abort();
    const fresh = createConversation();
    setActiveId(fresh.id);
    setMessages([]);
    setSummary(undefined);
    setCompactedUpToId(undefined);
  }, [sending]);

  // 切换会话
  const handleSelectConv = useCallback(
    (id: string) => {
      if (id === activeId) return;
      if (sending) abortRef.current?.abort();
      const conv = convs.find((c) => c.id === id);
      if (!conv) return;
      setActiveId(id);
      setMessages(conv.messages);
      setSummary(conv.summary);
      setCompactedUpToId(conv.compactedUpToId);
    },
    [activeId, convs, sending]
  );

  // 删除会话：删后切到最近的一个，没有则进入空状态
  const handleDeleteConv = useCallback(
    (id: string) => {
      setConvs((prev) => {
        const next = removeConversation(prev, id);
        persist(next);
        if (id === activeId) {
          const recent = sortByRecent(next)[0];
          if (recent) {
            setActiveId(recent.id);
            setMessages(recent.messages);
            setSummary(recent.summary);
            setCompactedUpToId(recent.compactedUpToId);
          } else {
            const fresh = createConversation();
            setActiveId(fresh.id);
            setMessages([]);
            setSummary(undefined);
            setCompactedUpToId(undefined);
          }
        }
        return next;
      });
    },
    [activeId, persist]
  );

  // 重命名会话
  const handleRenameConv = useCallback(
    (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      setConvs((prev) => {
        const next = prev.map((c) =>
          c.id === id ? { ...c, title: clean } : c
        );
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const patchMessage = useCallback(
    (id: string, patch: Partial<ChatMessage>) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
      );
    },
    []
  );

  const handleSend = useCallback(
    async (text: string, files: string[] = [], baseOverride?: ChatMessage[]) => {
      if (sending) return;
      if (!apiKey) {
        setSettingsOpen(true);
        return;
      }

      // 基础消息：默认为当前全部消息；重答/编辑时传入截断后的历史
      const base = baseOverride ?? messages;

      // 只传文件不打字时，给一个默认提问，避免空 user 消息被过滤
      const userText =
        text.trim() === '' && files.length > 0
          ? '请阅读我上传的文件并总结其内容。'
          : text;
      const userMsg: ChatMessage = {
        id: genId(),
        role: 'user',
        content: userText,
        done: true,
      };
      const aiMsg: ChatMessage = {
        id: genId(),
        role: 'assistant',
        content: '',
        reasoning: '',
        done: false,
      };

      const withUser = [...base, userMsg, aiMsg];
      setMessages(withUser);
      syncActive(withUser); // 发出即落盘（生成标题）
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      // 流式累积到本地变量，结束后一次性落盘
      let acc = aiMsg;
      // 本次发送所用的摘要状态（压缩可能更新它）
      let curSummary = summary;
      let curCompactedUpToId = compactedUpToId;

      try {
        // 超阈值先压缩历史（含本次用户消息）
        const historyMsgs = [...base, userMsg];
        if (shouldCompact(historyMsgs, compactThreshold)) {
          patchMessage(aiMsg.id, { compacting: true });
          const toCompact = messagesToCompact(historyMsgs, keepRecent);
          if (toCompact.length > 0) {
            const transcript = renderTranscript(toCompact);
            curSummary = await summarize(
              apiKey,
              transcript,
              curSummary,
              controller.signal
            );
            curCompactedUpToId = toCompact[toCompact.length - 1].id;
            setSummary(curSummary);
            setCompactedUpToId(curCompactedUpToId);
          }
          patchMessage(aiMsg.id, { compacting: false });
        }

        // 读取本地文件：上传按钮选的 + 消息文字里写的路径，合并去重
        let fileContext: string | undefined;
        let imageContext: string | undefined;
        const paths = mergePaths(files, extractPaths(text));
        if (paths.length > 0 && window.api?.readFile) {
          patchMessage(aiMsg.id, { reading: true });
          const results = await Promise.all(
            paths.map((p) => window.api.readFile(p))
          );

          // 文本/Office/PDF：直接把内容拼进上下文
          const textResults = results.filter((r) => r.kind !== 'image');
          if (textResults.length > 0) {
            fileContext = formatFileContext(textResults);
          }

          // 图片：逐张调 GLM-4V-Flash 转成文字（未配智谱 Key 则标记失败）
          const imageResults = results.filter((r) => r.kind === 'image');
          const imgOut: ImageResult[] = [];
          for (const img of imageResults) {
            const name = basename(img.path);
            if (!img.ok) {
              imgOut.push({ name, ok: false, text: '', error: img.error });
              continue;
            }
            if (!zhipuKey) {
              imgOut.push({
                name,
                ok: false,
                text: '',
                error: '未配置智谱 API Key，无法识别图片',
              });
              continue;
            }
            try {
              const desc = await describeImage(zhipuKey, img.dataUrl);
              imgOut.push({ name, ok: true, text: desc, error: '' });
            } catch (e) {
              imgOut.push({
                name,
                ok: false,
                text: '',
                error: (e as Error).message,
              });
            }
          }
          if (imgOut.length > 0) {
            imageContext = formatImageContext(imgOut);
          }

          // 附件标签：图片用识别结果的成败，其余用读取成败
          const imgOkByPath = new Map(
            imageResults.map((r, i) => [r.path, imgOut[i].ok])
          );
          const attachments: FileAttachment[] = results.map((r) => ({
            path: r.path,
            name: basename(r.path),
            ok:
              r.kind === 'image'
                ? imgOkByPath.get(r.path) ?? false
                : r.ok,
            isImage: r.kind === 'image',
          }));
          setMessages((prev) =>
            prev.map((m) => (m.id === userMsg.id ? { ...m, attachments } : m))
          );
          patchMessage(aiMsg.id, { reading: false });
        }

        let searchContext: string | undefined;
        if (web && tavilyKey) {
          patchMessage(aiMsg.id, { searching: true });
          const results = await search(tavilyKey, userText, 5, controller.signal);
          searchContext = formatResults(text, results);
          patchMessage(aiMsg.id, { searching: false });
        }

        // 合并：角色预设 + 文件、图片识别、搜索三类上下文
        const preset = presetPrompt(presetId);
        const systemPrompt =
          [preset, fileContext, imageContext, searchContext]
            .filter(Boolean)
            .join('\n\n') || undefined;

        const apiMessages = buildApiMessages(
          [...base, userMsg],
          curSummary,
          curCompactedUpToId,
          systemPrompt
        );

        await streamChat(
          {
            apiKey,
            model,
            messages: apiMessages,
            thinking,
            signal: controller.signal,
          },
          (chunk) => {
            acc = {
              ...acc,
              content: acc.content + (chunk.content ?? ''),
              reasoning: (acc.reasoning ?? '') + (chunk.reasoning ?? ''),
              searching: false,
            };
            setMessages((prev) =>
              prev.map((m) => (m.id === aiMsg.id ? acc : m))
            );
          }
        );
        acc = { ...acc, done: true };
      } catch (e) {
        if ((e as Error).name === 'AbortError') {
          acc = { ...acc, done: true };
        } else {
          acc = { ...acc, done: true, error: (e as Error).message };
        }
      } finally {
        setMessages((prev) => {
          const final = prev.map((m) => (m.id === aiMsg.id ? acc : m));
          // 回答结束后落盘，连同更新后的摘要
          syncActive(final, {
            summary: curSummary,
            compactedUpToId: curCompactedUpToId,
          });
          return final;
        });
        setSending(false);
        abortRef.current = null;
      }
    },
    [
      apiKey,
      tavilyKey,
      zhipuKey,
      web,
      messages,
      model,
      thinking,
      sending,
      summary,
      compactedUpToId,
      compactThreshold,
      keepRecent,
      presetId,
      patchMessage,
      syncActive,
    ]
  );

  // 切换角色预设：即时持久化
  const handlePresetChange = useCallback((id: string) => {
    setPresetId(id);
    window.api?.setPresetId(id);
  }, []);

  // 重新生成：丢弃这条 AI 回复，用它对应的上一条用户消息重新提问
  const handleRegenerate = useCallback(
    (aiMsgId: string) => {
      if (sending) return;
      const idx = messages.findIndex((m) => m.id === aiMsgId);
      if (idx < 1) return;
      const userMsg = messages[idx - 1];
      if (userMsg.role !== 'user') return;
      const base = messagesBefore(messages, userMsg.id);
      handleSend(userMsg.content, [], base);
    },
    [messages, sending, handleSend]
  );

  // 编辑重发：改写某条用户消息内容，截断其后所有消息后重新发送
  const handleEditResend = useCallback(
    (userMsgId: string, newText: string) => {
      if (sending) return;
      const clean = newText.trim();
      if (!clean) return;
      const base = messagesBefore(messages, userMsgId);
      handleSend(clean, [], base);
    },
    [messages, sending, handleSend]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  // 导出某会话为 Markdown 文件
  const handleExportConv = useCallback(
    (id: string) => {
      const conv =
        id === activeId
          ? { title: deriveTitle(messages), messages }
          : convs.find((c) => c.id === id);
      if (!conv || conv.messages.length === 0) return;
      const md = conversationToMarkdown(conv.title, conv.messages);
      const safe = conv.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
      window.api?.saveFile(`${safe}.md`, md);
    },
    [activeId, messages, convs]
  );

  return (
    <div className="app">
      <Sidebar
        conversations={sortByRecent(convs)}
        activeId={activeId}
        onSelect={handleSelectConv}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConv}
        onRename={handleRenameConv}
        onExport={handleExportConv}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <main className="chat-area">
        <MessageList
          messages={messages}
          compactedUpToId={compactedUpToId}
          sending={sending}
          onRegenerate={handleRegenerate}
          onEditResend={handleEditResend}
        />
        <InputBar
          onSend={handleSend}
          onStop={handleStop}
          sending={sending}
          model={model}
          onModelChange={setModel}
          thinking={thinking}
          onThinkingChange={setThinking}
          web={web}
          onWebChange={handleWebChange}
          presetId={presetId}
          onPresetChange={handlePresetChange}
        />
      </main>
      {settingsOpen && (
        <SettingsModal
          apiKey={apiKey}
          tavilyKey={tavilyKey}
          zhipuKey={zhipuKey}
          compactThreshold={compactThreshold}
          keepRecent={keepRecent}
          onSave={saveSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
