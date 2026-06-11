import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, Model, ApiMessage } from './types';
import { streamChat } from './api/deepseek';
import { search, formatResults } from './api/tavily';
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
  const [model, setModel] = useState<Model>('deepseek-v4-flash');
  const [thinking, setThinking] = useState(false);
  const [web, setWeb] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [tavilyKey, setTavilyKey] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // 启动：读取 Key 与已保存的会话
  useEffect(() => {
    window.api?.getApiKey().then((key) => setApiKey(key));
    window.api?.getTavilyApiKey().then((key) => setTavilyKey(key));
    window.api?.getConversations().then((list) => {
      const loaded = (list as Conversation[]) ?? [];
      setConvs(loaded);
      const recent = sortByRecent(loaded)[0];
      if (recent) {
        setActiveId(recent.id);
        setMessages(recent.messages);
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
    (msgs: ChatMessage[]) => {
      if (msgs.length === 0) return;
      setConvs((prev) => {
        const existing =
          prev.find((c) => c.id === activeId) ?? {
            ...createConversation(),
            id: activeId || genId(),
          };
        const updated = updateConversationMessages(existing, msgs);
        const next = upsertConversation(prev, updated);
        persist(next);
        return next;
      });
    },
    [activeId, persist]
  );

  const saveKeys = useCallback(
    async (deepseek: string, tavily: string) => {
      await window.api?.setApiKey(deepseek);
      await window.api?.setTavilyApiKey(tavily);
      setApiKey(deepseek);
      setTavilyKey(tavily);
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
          } else {
            const fresh = createConversation();
            setActiveId(fresh.id);
            setMessages([]);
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

      const history: ApiMessage[] = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const withUser = [...messages, userMsg, aiMsg];
      setMessages(withUser);
      syncActive(withUser); // 发出即落盘（生成标题）
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      // 流式累积到本地变量，结束后一次性落盘
      let acc = aiMsg;

      try {
        let systemPrompt: string | undefined;
        if (web && tavilyKey) {
          patchMessage(aiMsg.id, { searching: true });
          const results = await search(tavilyKey, text, 5, controller.signal);
          systemPrompt = formatResults(text, results);
          patchMessage(aiMsg.id, { searching: false });
        }

        await streamChat(
          {
            apiKey,
            model,
            messages: history,
            thinking,
            systemPrompt,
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
          syncActive(final); // 回答结束后落盘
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
        <MessageList messages={messages} />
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
          onSave={saveKeys}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
