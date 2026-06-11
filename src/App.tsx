import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, Model, ApiMessage } from './types';
import { streamChat } from './api/deepseek';
import { search, formatResults } from './api/tavily';
import Sidebar from './components/Sidebar';
import MessageList from './components/MessageList';
import InputBar from './components/InputBar';
import SettingsModal from './components/SettingsModal';

function newId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [model, setModel] = useState<Model>('deepseek-v4-flash');
  const [thinking, setThinking] = useState(false);
  const [web, setWeb] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [tavilyKey, setTavilyKey] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // 启动时读取已保存的 Key（window.api 仅在 Electron 中存在）
  useEffect(() => {
    window.api?.getApiKey().then((key) => setApiKey(key));
    window.api?.getTavilyApiKey().then((key) => setTavilyKey(key));
  }, []);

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

  // 点联网开关：没配 Tavily key 时引导去设置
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

  // 新对话：清空当前消息（不做历史持久化）
  const handleNewChat = useCallback(() => {
    if (sending) abortRef.current?.abort();
    setMessages([]);
  }, [sending]);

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
        id: newId(),
        role: 'user',
        content: text,
        done: true,
      };
      const aiMsg: ChatMessage = {
        id: newId(),
        role: 'assistant',
        content: '',
        reasoning: '',
        done: false,
      };

      const history: ApiMessage[] = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMsg, aiMsg]);
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // 联网：先搜后答
        let systemPrompt: string | undefined;
        if (web && tavilyKey) {
          patchMessage(aiMsg.id, { searching: true });
          const results = await search(
            tavilyKey,
            text,
            5,
            controller.signal
          );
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
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== aiMsg.id) return m;
                return {
                  ...m,
                  content: m.content + (chunk.content ?? ''),
                  reasoning: (m.reasoning ?? '') + (chunk.reasoning ?? ''),
                };
              })
            );
          }
        );
        patchMessage(aiMsg.id, { done: true });
      } catch (e) {
        if ((e as Error).name === 'AbortError') {
          patchMessage(aiMsg.id, { done: true });
        } else {
          patchMessage(aiMsg.id, {
            done: true,
            error: (e as Error).message,
          });
        }
      } finally {
        setSending(false);
        abortRef.current = null;
      }
    },
    [apiKey, tavilyKey, web, messages, model, thinking, sending, patchMessage]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return (
    <div className="app">
      <Sidebar
        onNewChat={handleNewChat}
        onOpenSettings={() => setSettingsOpen(true)}
        hasMessages={messages.length > 0}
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
