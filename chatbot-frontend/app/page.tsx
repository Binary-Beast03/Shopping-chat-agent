"use client"
import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Wrench, ShoppingBag, IndianRupee, ExternalLink, Camera, Battery } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

// Use environment variable for API URL
const API_URL = process.env.NEXT_PUBLIC_API_URL_BACKEND || 'http://localhost:8000';

interface Tool {
    name: string;
    args: string;
    result: string;
}

interface Product {
    name: string;
    brand?: string;
    model?: string;
    image?: string;
    price?: string | number;
    camera_score?: number;
    camera_mp?: number;
    battery_mah?: number;
    buy_link?: string;
    specs?: Record<string, any>;
}

interface Message {
    role: string;
    content: string;
    tools: Tool[];
    products: Product[];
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
        if (!userId) return;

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
                    products: [],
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
                                    assistantMessage.content += decodeHtmlEntities(data.content);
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

                                case 'products':
                                    assistantMessage.products = data.content;
                                    setStreamingMessage({ ...assistantMessage });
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
                        products: [],
                        timestamp: new Date().toISOString()
                    }
                ]);
                setStreamingMessage(null);
            } finally {
                setLoading(false);
            }
        };

        sendInitialMessage();
    }, [userId]);

    const sendMessage = async () => {
        if (!input.trim() || loading || !userId) return;

        const userMessage: Message = {
            role: 'user',
            content: input,
            tools: [],
            products: [],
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
                products: [],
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
                                assistantMessage.content += decodeHtmlEntities(data.content);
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

                            case 'products':
                                assistantMessage.products = data.content;
                                setStreamingMessage({ ...assistantMessage });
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
                    products: [],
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

    // Decode HTML entities
    const decodeHtmlEntities = (text: string): string => {
        if (typeof window === 'undefined') return text;

        // First, handle common entities with direct replacement
        let decoded = text
            .replace(/&#8377;/g, '₹')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'");

        // Then use DOM parser for any remaining entities
        try {
            const txt = document.createElement('textarea');
            txt.innerHTML = decoded;
            decoded = txt.value;
            txt.remove();
        } catch (e) {
            console.error('Error decoding HTML entities:', e);
        }

        return decoded;
    };

    const renderProductCard = (product: Product, idx: number) => {
        const CardWrapper = product.buy_link ? 'a' : 'div';
        const cardProps = product.buy_link
            ? {
                href: product.buy_link,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'block bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm hover:shadow-lg hover:border-purple-300 transition-all cursor-pointer group'
            }
            : {
                className: 'bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm'
            };

        return (
            <CardWrapper key={idx} {...cardProps}>
                {product.image && (
                    <div className="aspect-square w-full bg-gray-100 flex items-center justify-center relative overflow-hidden">
                        <img
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                                e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="200"%3E%3Crect fill="%23f3f4f6" width="200" height="200"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%239ca3af" font-family="sans-serif" font-size="16"%3ENo Image%3C/text%3E%3C/svg%3E';
                            }}
                        />
                        {product.buy_link && (
                            <div className="absolute top-2 right-2 bg-purple-600 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                                <ExternalLink className="w-4 h-4" />
                            </div>
                        )}
                    </div>
                )}
                <div className="p-4">
                    <div className="mb-2">
                        {product.brand && (
                            <span className="text-xs font-semibold text-purple-600 uppercase tracking-wide">
                                {product.brand}
                            </span>
                        )}
                        <h3 className="font-bold text-gray-900 text-lg line-clamp-2 group-hover:text-purple-600 transition-colors">
                            {product.name}
                        </h3>
                    </div>

                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        {product.price && (
                            <div className="flex items-center gap-1 text-xl font-bold text-purple-600">
                                <IndianRupee className="w-5 h-5" />
                                <span>{typeof product.price === 'number' ? product.price.toLocaleString('en-IN') : product.price}</span>
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            {product.camera_score && (
                                <div className="flex items-center gap-1 bg-yellow-50 px-2 py-1 rounded">
                                    <span className="text-xs text-gray-600">Camera:</span>
                                    <span className="text-sm font-bold text-yellow-600">{product.camera_score}/10</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Quick specs badges */}
                    {(product.camera_mp || product.battery_mah) && (
                        <div className="flex items-center gap-3 mb-3 pb-3 border-b border-gray-100">
                            {product.camera_mp && (
                                <div className="flex items-center gap-1 text-sm text-gray-700">
                                    <Camera className="w-4 h-4 text-purple-500" />
                                    <span className="font-medium">{product.camera_mp}MP</span>
                                </div>
                            )}
                            {product.battery_mah && (
                                <div className="flex items-center gap-1 text-sm text-gray-700">
                                    <Battery className="w-4 h-4 text-green-500" />
                                    <span className="font-medium">{product.battery_mah}mAh</span>
                                </div>
                            )}
                        </div>
                    )}

                    {product.specs && Object.keys(product.specs).length > 0 && (
                        <div className="space-y-1.5">
                            {Object.entries(product.specs).map(([key, value]) => (
                                <div key={key} className="flex justify-between text-sm gap-2">
                                    <span className="text-gray-600 capitalize font-medium">
                                        {key.replace(/_/g, ' ')}:
                                    </span>
                                    <span className="text-gray-900 text-right flex-1">
                                        {typeof value === 'string' ? value : JSON.stringify(value)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {product.buy_link && (
                        <div className="mt-4 pt-3 border-t border-gray-100">
                            <div className="flex items-center justify-center gap-2 text-purple-600 font-semibold text-sm group-hover:text-purple-700">
                                <span>View Details</span>
                                <ExternalLink className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </div>
                        </div>
                    )}
                </div>
            </CardWrapper>
        );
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

            {msg.products && msg.products.length > 0 && (
                <div className="mb-4">
                    <div className="flex items-center gap-2 mb-3">
                        <ShoppingBag className="w-5 h-5 text-purple-600" />
                        <span className="font-semibold text-gray-900">
                            Found {msg.products.length} {msg.products.length === 1 ? 'product' : 'products'}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {msg.products.map((product, idx) => renderProductCard(product, idx))}
                    </div>
                </div>
            )}

            {msg.content && (
                <div className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-800 prose-strong:text-gray-900 prose-ul:text-gray-800 prose-ol:text-gray-800 prose-li:text-gray-800">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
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
                <div className="max-w-6xl mx-auto flex items-center gap-3">
                    <div className="bg-gradient-to-r from-purple-500 to-blue-500 p-2 rounded-lg">
                        <Bot className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">AI Phone Assistant</h1>
                        <p className="text-sm text-gray-500">Powered by LangGraph & Gemini</p>
                    </div>
                </div>
            </div>

            {/* Messages Container */}
            <div className="flex-1 overflow-y-auto p-4">
                <div className="max-w-6xl mx-auto space-y-4">
                    {allMessages.length === 0 && (
                        <div className="text-center py-12">
                            <Bot className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                            <h2 className="text-xl font-semibold text-gray-600 mb-2">
                                Start a conversation
                            </h2>
                            <p className="text-gray-500">Ask me about phones! I can help you find the perfect device.</p>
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
                                className={`max-w-4xl p-4 rounded-2xl ${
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
                <div className="max-w-6xl mx-auto flex gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Ask me about phones..."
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