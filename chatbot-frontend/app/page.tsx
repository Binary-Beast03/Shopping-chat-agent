"use client"
import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Wrench, Code } from 'lucide-react';

// Use environment variable for API URL
const API_URL = process.env.NEXT_PUBLIC_API_URL_BACKEND || 'http://localhost:8000';

interface Tool {
    name: string;
    args: string;
    result: string;
}

interface Message {
    role: string;
    content: string;
    tools: Tool[];
    timestamp: string;
}

// Generate or retrieve user ID
const getUserId = (): string => {
    // Check if we're in the browser
    if (typeof window === 'undefined') return '';

    const USER_ID_KEY = 'chat_user_id';

    // Try to get existing user ID
    let userId = sessionStorage.getItem(USER_ID_KEY);

    // If no user ID exists, create a new one
    if (!userId) {
        userId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        sessionStorage.setItem(USER_ID_KEY, userId);
    }

    return userId;
};

export default function ChatBot() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(false);
    const [streamingMessage, setStreamingMessage] = useState<Message | null>(null);
    const [userId, setUserId] = useState<string>('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Initialize user ID on mount
    useEffect(() => {
        setUserId(getUserId());
    }, []);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, streamingMessage]);

    // Auto-send initial message on page load
    useEffect(() => {
        if (!userId) return; // Wait for userId to be set

        const sendInitialMessage = async () => {
            try {
                const response = await fetch(`${API_URL}/api/v1/chat`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        message: 'Who are you, greet with hello and in brief',
                        chat_history: [],
                        user_id: userId
                    }),
                });

                if (!response.ok) throw new Error('Failed to get response');
                if (!response.body) throw new Error('Response body is null');

                const reader = response.body.getReader();
                const decoder = new TextDecoder();

                const assistantMessage: Message = {
                    role: 'assistant',
                    content: '',
                    tools: [],
                    timestamp: new Date().toISOString()
                };

                setStreamingMessage(assistantMessage);

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    const chunk = decoder.decode(value);
                    const lines = chunk.split('\n').filter(line => line.trim());

                    for (const line of lines) {
                        try {
                            const data = JSON.parse(line);

                            switch (data.type) {
                                case 'answer':
                                    assistantMessage.content += data.content;
                                    setStreamingMessage({ ...assistantMessage });
                                    break;

                                case 'tool_name':
                                    assistantMessage.tools.push({
                                        name: data.content,
                                        args: '',
                                        result: ''
                                    });
                                    setStreamingMessage({ ...assistantMessage });
                                    break;

                                case 'tool_args':
                                    if (assistantMessage.tools.length > 0) {
                                        const lastTool = assistantMessage.tools[assistantMessage.tools.length - 1];
                                        lastTool.args = data.content;
                                        setStreamingMessage({ ...assistantMessage });
                                    }
                                    break;

                                case 'tool_content':
                                    if (assistantMessage.tools.length > 0) {
                                        const lastTool = assistantMessage.tools[assistantMessage.tools.length - 1];
                                        lastTool.result = data.content;
                                        setStreamingMessage({ ...assistantMessage });
                                    }
                                    break;
                            }
                        } catch (e) {
                            console.error('Error parsing JSON:', e);
                        }
                    }
                }

                setMessages([assistantMessage]);
                setStreamingMessage(null);

            } catch (error) {
                console.error('Error:', error);
                setMessages([
                    {
                        role: 'assistant',
                        content: 'Sorry, I encountered an error. Please try again.',
                        tools: [],
                        timestamp: new Date().toISOString()
                    }
                ]);
                setStreamingMessage(null);
            } finally {
                setLoading(false);
            }
        };

        sendInitialMessage();
    }, [userId]); // Depend on userId



    const sendMessage = async () => {
        if (!input.trim() || loading || !userId) return;

        const userMessage: Message = {
            role: 'user',
            content: input,
            tools: [],
            timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, userMessage]);
        const currentInput = input;
        setInput('');
        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/v1/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: currentInput,
                    chat_history: messages,
                    user_id: userId
                }),
            });

            if (!response.ok) throw new Error('Failed to get response');

            if (!response.body) throw new Error('Response body is null');

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            const assistantMessage: Message = {
                role: 'assistant',
                content: '',
                tools: [],
                timestamp: new Date().toISOString()
            };

            setStreamingMessage(assistantMessage);

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n').filter(line => line.trim());

                for (const line of lines) {
                    try {
                        const data = JSON.parse(line);

                        switch (data.type) {
                            case 'answer':
                                assistantMessage.content += data.content;
                                setStreamingMessage({ ...assistantMessage });
                                break;

                            case 'tool_name':
                                assistantMessage.tools.push({
                                    name: data.content,
                                    args: '',
                                    result: ''
                                });
                                setStreamingMessage({ ...assistantMessage });
                                break;

                            case 'tool_args':
                                if (assistantMessage.tools.length > 0) {
                                    const lastTool = assistantMessage.tools[assistantMessage.tools.length - 1];
                                    lastTool.args = data.content;
                                    setStreamingMessage({ ...assistantMessage });
                                }
                                break;

                            case 'tool_content':
                                if (assistantMessage.tools.length > 0) {
                                    const lastTool = assistantMessage.tools[assistantMessage.tools.length - 1];
                                    lastTool.result = data.content;
                                    setStreamingMessage({ ...assistantMessage });
                                }
                                break;
                        }
                    } catch (e) {
                        console.error('Error parsing JSON:', e);
                    }
                }
            }

            setMessages(prev => [...prev, assistantMessage]);
            setStreamingMessage(null);

        } catch (error) {
            console.error('Error:', error);
            setMessages(prev => [
                ...prev,
                {
                    role: 'assistant',
                    content: 'Sorry, I encountered an error. Please try again.',
                    tools: [],
                    timestamp: new Date().toISOString()
                },
            ]);
            setStreamingMessage(null);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const renderMessage = (msg: Message) => (
        <div>
            {msg.tools && msg.tools.length > 0 && (
                <div className="space-y-2 mb-3">
                    {msg.tools.map((tool, idx) => (
                        <div key={idx} className="border border-purple-200 rounded-lg p-3 bg-purple-50">
                            <div className="flex items-center gap-2 mb-2">
                                <Wrench className="w-4 h-4 text-purple-600" />
                                <span className="font-semibold text-purple-900 text-sm">
                  {tool.name}
                </span>
                            </div>

                            {tool.args && tool.args !== 'No arguments' && (
                                <div className="mb-2">
                                    <div className="text-xs text-gray-600 mb-1">Arguments:</div>
                                    <div className="bg-white p-2 rounded text-xs font-mono text-gray-700 overflow-x-auto">
                                        {typeof tool.args === 'string' ? tool.args : JSON.stringify(tool.args, null, 2)}
                                    </div>
                                </div>
                            )}

                            {tool.result && (
                                <div>
                                    <div className="text-xs text-gray-600 mb-1">Result:</div>
                                    <div className="bg-white p-2 rounded text-xs text-gray-700 max-h-32 overflow-y-auto">
                                        {tool.result}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {msg.content && (
                <p className="whitespace-pre-wrap">{msg.content}</p>
            )}
        </div>
    );

    const allMessages = streamingMessage
        ? [...messages, streamingMessage]
        : messages;

    return (
        <div className="flex flex-col h-screen bg-gradient-to-br from-purple-50 to-blue-50">
            {/* Header */}
            <div className="bg-white shadow-md p-4 border-b border-gray-200">
                <div className="max-w-4xl mx-auto flex items-center gap-3">
                    <div className="bg-gradient-to-r from-purple-500 to-blue-500 p-2 rounded-lg">
                        <Bot className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Shopping Chat Agent (Mobiles)</h1>
                        <p className="text-sm text-gray-500">Powered by LangGraph & Gemini</p>
                    </div>
                </div>
            </div>

            {/* Messages Container */}
            <div className="flex-1 overflow-y-auto p-4">
                <div className="max-w-4xl mx-auto space-y-4">
                    {allMessages.length === 0 && (
                        <div className="text-center py-12">
                            <Bot className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                            <h2 className="text-xl font-semibold text-gray-600 mb-2">
                                Start a conversation
                            </h2>
                            <p className="text-gray-500">Ask me anything! I can use tools to help you.</p>
                        </div>
                    )}

                    {allMessages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`flex gap-3 ${
                                msg.role === 'user' ? 'justify-end' : 'justify-start'
                            }`}
                        >
                            {msg.role === 'assistant' && (
                                <div className="bg-gradient-to-r from-purple-500 to-blue-500 p-2 rounded-lg h-10 w-10 flex items-center justify-center flex-shrink-0">
                                    <Bot className="w-5 h-5 text-white" />
                                </div>
                            )}

                            <div
                                className={`max-w-2xl p-4 rounded-2xl ${
                                    msg.role === 'user'
                                        ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white'
                                        : 'bg-white text-gray-800 shadow-md'
                                }`}
                            >
                                {msg.role === 'assistant' ? renderMessage(msg) : (
                                    <p className="whitespace-pre-wrap">{msg.content}</p>
                                )}
                            </div>

                            {msg.role === 'user' && (
                                <div className="bg-gray-700 p-2 rounded-lg h-10 w-10 flex items-center justify-center flex-shrink-0">
                                    <User className="w-5 h-5 text-white" />
                                </div>
                            )}
                        </div>
                    ))}

                    {loading && !streamingMessage && (
                        <div className="flex gap-3">
                            <div className="bg-gradient-to-r from-purple-500 to-blue-500 p-2 rounded-lg h-10 w-10 flex items-center justify-center">
                                <Bot className="w-5 h-5 text-white" />
                            </div>
                            <div className="bg-white p-4 rounded-2xl shadow-md">
                                <Loader2 className="w-5 h-5 animate-spin text-gray-600" />
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>
            </div>

            {/* Input Area */}
            <div className="bg-white border-t border-gray-200 p-4">
                <div className="max-w-4xl mx-auto flex gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Type your message..."
                        disabled={loading}
                        className="flex-1 p-4 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-800"
                    />
                    <button
                        onClick={sendMessage}
                        disabled={loading || !input.trim()}
                        className="bg-gradient-to-r from-purple-500 to-blue-500 text-white p-4 rounded-xl hover:from-purple-600 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center min-w-[60px]"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}