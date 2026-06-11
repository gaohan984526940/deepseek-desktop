import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, Model, FileAttachment } from './types';
import { streamChat } from './api/deepseek';
import { search, formatResults } from './api/tavily';
import {
  extractPaths,
  basename,
  formatFileContext,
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
  sortByRecent,
  genId,
} from './conversations';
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
  const [compactThreshold, setCompactThreshold] = useState(20);
  const [keepRecent, setKeepRecent] = useState(6);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // 启动：读取 Key 与已保存的会话
  useEffect(() => {
    window.api?.getApiKey().then((key) => setApiKey(key));
    window.api?.getTavilyApiKey().then((key) => setTavilyKey(key));
    window.api?.getCompact().then((c) => {
      setCompactThreshold(c.compactThreshold);
      setKeepRecent(c.keepRecent);
    });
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
      threshold: number,
      keep: number
    ) => {
      await window.api?.setApiKey(deepseek);
      await window.api?.setTavilyApiKey(tavily);
      await window.api?.setCompact(threshold, keep);
      setApiKey(deepseek);
      setTavilyKey(tavily);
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
    async (text: string) => {
      if (sending) return;
      if (!apiKey) {
        setSettingsOpen(true);
        return;
      }

      const userMsg: ChatMessage = {
        id: genId(),
        role: 'user',
        content: text,
        done: true,
      };
      const aiMsg: ChatMessage = {
        id: genId(),
        role: 'assistant',
        content: '',
        reasoning: '',
        done: false,
      };

      const withUser = [...messages, userMsg, aiMsg];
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
        const historyMsgs = [...messages, userMsg];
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

        // 读取消息中引用的本地文件
        let fileContext: string | undefined;
        const paths = extractPaths(text);
        if (paths.length > 0 && window.api?.readFile) {
          patchMessage(aiMsg.id, { reading: true });
          const results = await Promise.all(
            paths.map((p) => window.api.readFile(p))
          );
          fileContext = formatFileContext(results);
          const attachments: FileAttachment[] = results.map((r) => ({
            path: r.path,
            name: basename(r.path),
            ok: r.ok,
          }));
          // 把附件标记记到用户消息上（界面显示标签）
          setMessages((prev) =>
            prev.map((m) => (m.id === userMsg.id ? { ...m, attachments } : m))
          );
          patchMessage(aiMsg.id, { reading: false });
        }

        let searchContext: string | undefined;
        if (web && tavilyKey) {
          patchMessage(aiMsg.id, { searching: true });
          const results = await search(tavilyKey, text, 5, controller.signal);
          searchContext = formatResults(text, results);
          patchMessage(aiMsg.id, { searching: false });
        }

        // 合并文件上下文与搜索上下文
        const systemPrompt =
          [fileContext, searchContext].filter(Boolean).join('\n\n') ||
          undefined;

        const apiMessages = buildApiMessages(
          [...messages, userMsg],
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
      web,
      messages,
      model,
      thinking,
      sending,
      summary,
      compactedUpToId,
      compactThreshold,
      keepRecent,
      patchMessage,
      syncActive,
    ]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return (
    <div className="app">
      <Sidebar
        conversations={sortByRecent(convs)}
        activeId={activeId}
        onSelect={handleSelectConv}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConv}
        onRename={handleRenameConv}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <main className="chat-area">
        <MessageList messages={messages} compactedUpToId={compactedUpToId} />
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
        />
      </main>
      {settingsOpen && (
        <SettingsModal
          apiKey={apiKey}
          tavilyKey={tavilyKey}
          compactThreshold={compactThreshold}
          keepRecent={keepRecent}
          onSave={saveSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
