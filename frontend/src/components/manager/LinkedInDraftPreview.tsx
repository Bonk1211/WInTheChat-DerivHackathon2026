"use client";

import { ReactNode } from "react";
import { Heart, Sparkles } from "lucide-react";

interface Props {
    ticker: string;
    changePct: number;
    content: string;
    hashtags?: string[];
    imageUrl?: string;
    videoUrl?: string;
    userName?: string;
}

function renderContentWithHashtags(text: string, color: string): ReactNode[] {
    return text.split(/(#\w+)/g).map((part, i) =>
        /^#\w+/.test(part)
            ? <span key={i} className="font-bold hover:underline cursor-pointer" style={{ color }}>{part}</span>
            : part
    );
}

export default function LinkedInDraftPreview({ ticker, changePct, content, hashtags = [], imageUrl, videoUrl, userName = "WInTheChat" }: Props) {
    const isPositive = changePct >= 0;
    const initial = userName.charAt(0).toUpperCase();

    return (
        <div
            className="bg-white rounded-lg border border-[#e0e0e0] w-full shadow-sm"
            style={{ fontFamily: '-apple-system, system-ui, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Fira Sans", Ubuntu, Oxygen, "Oxygen Sans", Cantarell, "Droid Sans", "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Lucida Grande", Helvetica, Arial, sans-serif' }}
        >
            {/* Header */}
            <div className="p-3 pb-0">
                <div className="flex gap-2">
                    {/* Profile Picture */}
                    <div className="flex-shrink-0">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0a66c2] to-[#004182] flex items-center justify-center">
                            <span className="text-white font-bold text-sm">{initial}</span>
                        </div>
                    </div>

                    <div className="flex-1 min-w-0">
                        {/* Name & Headline */}
                        <div className="flex items-start justify-between">
                            <div>
                                <div className="flex items-center gap-1">
                                    <span className="font-semibold text-[12px] text-[#000000e6] hover:text-[#0a66c2] hover:underline cursor-pointer">{userName}</span>
                                    <span className="text-[10px] text-[#00000099]">• 1st</span>
                                </div>
                                <p className="text-[10px] text-[#00000099] line-clamp-1">134,892 followers</p>
                                <div className="flex items-center gap-1 text-[10px] text-[#00000099]">
                                    <span>2h</span>
                                    <span>•</span>
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" className="w-3 h-3" fill="currentColor">
                                        <path d="M8 1a7 7 0 107 7 7 7 0 00-7-7zM3 8a5 5 0 011-3l.55.55A1.5 1.5 0 015 6.62v1.07a.75.75 0 00.22.53l.56.56a.75.75 0 00.53.22H7v.69a.75.75 0 00.22.53l.56.56a.75.75 0 01.22.53V13a5 5 0 01-5-5zm6.24 4.83l2-2.46a.75.75 0 00.09-.8l-.58-1.16A.76.76 0 0010 8H7v-.19a.51.51 0 01.28-.45l.38-.19a.74.74 0 01.68 0L9 7.5l.38-.7a1 1 0 00.12-.48v-.85a.78.78 0 01.21-.53l1.07-1.09a5 5 0 01-1.54 9z" />
                                    </svg>
                                </div>
                            </div>
                            <button className="p-1.5 hover:bg-[#00000014] rounded-full transition-colors">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-6 h-6 text-[#00000099]" fill="currentColor">
                                    <path d="M14 12a2 2 0 11-4 0 2 2 0 014 0zM4 12a2 2 0 11-4 0 2 2 0 014 0zm16 0a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="px-3 pt-2">
                <p className="text-[12px] leading-[16px] text-[#000000e6] whitespace-pre-wrap">
                    {renderContentWithHashtags(content, "#0a66c2")}
                    {hashtags.length > 0 && (
                        <>
                            {"\n\n"}
                            <span className="text-[#0a66c2] font-bold hover:underline cursor-pointer">{hashtags.map(h => `#${h}`).join(" ")}</span>
                        </>
                    )}
                </p>
            </div>

            {/* Media */}
            <div className="mt-2">
                {videoUrl ? (
                    <video
                        src={videoUrl}
                        controls
                        playsInline
                        className="w-full h-[160px] object-cover bg-black"
                    />
                ) : imageUrl ? (
                    <img
                        src={imageUrl}
                        alt={`Generated for ${ticker}`}
                        className="w-full h-[160px] object-cover"
                        onError={(e) => {
                            console.error("Image load error:", e);
                            e.currentTarget.style.display = 'none';
                        }}
                    />
                ) : (
                    <div className={`w-full h-[160px] flex items-center justify-center ${isPositive ? "bg-gradient-to-br from-green-50 to-white" : "bg-gradient-to-br from-red-50 to-white"}`}>
                        <div className="text-center">
                            <p className={`text-3xl font-bold ${isPositive ? "text-[#057642]" : "text-[#cc1016]"}`}>
                                {isPositive ? "+" : ""}{changePct.toFixed(1)}%
                            </p>
                            <p className="text-[#00000099] text-xs mt-1">{ticker} Intraday</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Reactions Row */}
            <div className="px-3 py-1.5 flex items-center justify-between text-[10px] text-[#00000099] border-b border-[#e0e0e0]">
                <div className="flex items-center gap-0.5">
                    {/* Reaction icons */}
                    <div className="flex -space-x-1">
                        <div className="w-4 h-4 rounded-full bg-[#0a66c2] flex items-center justify-center z-30">
                            <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 text-white" fill="currentColor">
                                <path d="M19.46 11l-3.91-3.91a7 7 0 01-1.69-2.74l-.49-1.47A2.76 2.76 0 0010.76 1 2.75 2.75 0 008 3.74v1.12a9.19 9.19 0 00.46 2.85L8.89 9H4.12A2.12 2.12 0 002 11.12a2.16 2.16 0 00.92 1.76A2.11 2.11 0 002 14.62a2.14 2.14 0 001.28 2 2 2 0 00-.28 1 2.12 2.12 0 002 2.12v.14A2.12 2.12 0 007.12 22h7.49a8.08 8.08 0 003.58-.84l.31-.16H21V11z" />
                            </svg>
                        </div>
                        <div className="w-4 h-4 rounded-full bg-[#df704d] flex items-center justify-center z-20">
                            <Heart className="w-2 h-2 text-white fill-white" />
                        </div>
                        <div className="w-4 h-4 rounded-full bg-[#7fc15e] flex items-center justify-center z-10">
                            <Sparkles className="w-2 h-2 text-white fill-white" />
                        </div>
                    </div>
                    <span className="ml-1.5 hover:text-[#0a66c2] hover:underline cursor-pointer">1,247</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="hover:text-[#0a66c2] hover:underline cursor-pointer">89 comments</span>
                    <span>•</span>
                    <span className="hover:text-[#0a66c2] hover:underline cursor-pointer">32 reposts</span>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="px-1 py-0.5 flex items-center justify-around">
                <button className="flex-1 flex items-center justify-center gap-1 py-2 hover:bg-[#00000014] rounded-lg transition-colors group">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-4 h-4 text-[#00000099] group-hover:text-[#000000e6]" fill="currentColor">
                        <path d="M19.46 11l-3.91-3.91a7 7 0 01-1.69-2.74l-.49-1.47A2.76 2.76 0 0010.76 1 2.75 2.75 0 008 3.74v1.12a9.19 9.19 0 00.46 2.85L8.89 9H4.12A2.12 2.12 0 002 11.12a2.16 2.16 0 00.92 1.76A2.11 2.11 0 002 14.62a2.14 2.14 0 001.28 2 2 2 0 00-.28 1 2.12 2.12 0 002 2.12v.14A2.12 2.12 0 007.12 22h7.49a8.08 8.08 0 003.58-.84l.31-.16H21V11zM4 11.12a.12.12 0 01.12-.12h5.76l-.17-.65a9.82 9.82 0 01-.5-3.15V6c0-.76 1.25-.68 1.42-.06l.49 1.47a9 9 0 002.17 3.51l2.71 2.72V20h-2.79a6.06 6.06 0 01-2.68-.63l-.28-.13a.12.12 0 010-.21l.24-.11a.12.12 0 000-.22l-.32-.12a.12.12 0 010-.22l.24-.11a.12.12 0 000-.22l-.31-.12c-.07 0-.1-.1-.09-.16l.1-.2c.03-.06 0-.13-.08-.16l-.28-.11a.12.12 0 010-.22l.33-.15c.07-.03.1-.12.07-.19l-.33-.62a.12.12 0 01.06-.16l.14-.06H7.12A.12.12 0 017 17v-.12a.12.12 0 01.12-.12h.68a.1.1 0 00.1-.1v-.08a.12.12 0 00-.12-.12H5.12a.12.12 0 01-.12-.12v-.24a.12.12 0 01.12-.12h2.49a.1.1 0 00.1-.1v-.08a.12.12 0 00-.12-.12H4.12a.12.12 0 01-.12-.12v-.24a.12.12 0 01.12-.12h3a.12.12 0 00.12-.12v-.12a.12.12 0 00-.12-.12H3.12a.12.12 0 01-.12-.12v-.24a.12.12 0 01.12-.12h.76c.07 0 .12-.05.12-.12v-.12a.12.12 0 00-.12-.12H4z" />
                    </svg>
                    <span className="text-[11px] font-semibold text-[#00000099] group-hover:text-[#000000e6]">Like</span>
                </button>
                <button className="flex-1 flex items-center justify-center gap-1 py-2 hover:bg-[#00000014] rounded-lg transition-colors group">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-4 h-4 text-[#00000099] group-hover:text-[#000000e6]" fill="currentColor">
                        <path d="M7 9h10v1H7zm0 4h7v-1H7zm16-2a6.78 6.78 0 01-2.84 5.61L12 22v-4H8A7 7 0 018 4h8a7 7 0 017 7zm-2 0a5 5 0 00-5-5H8a5 5 0 000 10h6v2.28L19 15a4.79 4.79 0 002-4z" />
                    </svg>
                    <span className="text-[11px] font-semibold text-[#00000099] group-hover:text-[#000000e6]">Comment</span>
                </button>
                <button className="flex-1 flex items-center justify-center gap-1 py-2 hover:bg-[#00000014] rounded-lg transition-colors group">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-4 h-4 text-[#00000099] group-hover:text-[#000000e6]" fill="currentColor">
                        <path d="M13.96 5H6c-.55 0-1 .45-1 1v10l.02.17c.08.38.35.68.72.82l.13.01h8.07l4.06 3.42V11l-.02-.15c-.07-.37-.33-.66-.69-.8l-.13-.02zM6 20v2a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v1.5h2a2 2 0 012 2v9.43l-5-4.23z" />
                    </svg>
                    <span className="text-[11px] font-semibold text-[#00000099] group-hover:text-[#000000e6]">Repost</span>
                </button>
                <button className="flex-1 flex items-center justify-center gap-1 py-2 hover:bg-[#00000014] rounded-lg transition-colors group">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="w-4 h-4 text-[#00000099] group-hover:text-[#000000e6]" fill="currentColor">
                        <path d="M21 3L0 10l7.66 4.26L16 8l-6.26 8.34L14 24l7-21z" />
                    </svg>
                    <span className="text-[11px] font-semibold text-[#00000099] group-hover:text-[#000000e6]">Send</span>
                </button>
            </div>
        </div>
    );
}
