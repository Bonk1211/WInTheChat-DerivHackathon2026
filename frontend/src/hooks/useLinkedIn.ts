"use client";

import { useState, useEffect, useCallback } from "react";
import {
    getLinkedInStatus,
    getLinkedInAuthUrl,
    postToLinkedIn as apiPostToLinkedIn,
} from "@/lib/api";

interface UseLinkedInReturn {
    /** Whether the user has connected their LinkedIn account */
    isConnected: boolean;
    /** Whether the initial status check is in progress */
    isLoading: boolean;
    /** Redirect the user to LinkedIn OAuth consent */
    connect: () => Promise<void>;
    /** Post content to LinkedIn — auto-triggers connect() if not connected */
    postToLinkedIn: (
        content: string,
        imageUrl?: string
    ) => Promise<{ success: boolean; message: string }>;
}

export function useLinkedIn(): UseLinkedInReturn {
    const [isConnected, setIsConnected] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Check status on mount + after OAuth redirect
    useEffect(() => {
        const checkStatus = async () => {
            try {
                const { connected } = await getLinkedInStatus();
                setIsConnected(connected);
            } catch {
                setIsConnected(false);
            } finally {
                setIsLoading(false);
            }
        };

        checkStatus();

        // If we just came back from OAuth, re-check
        const params = new URLSearchParams(window.location.search);
        if (params.get("linkedin") === "connected") {
            // Clean up the URL query param
            const url = new URL(window.location.href);
            url.searchParams.delete("linkedin");
            url.searchParams.delete("message");
            window.history.replaceState({}, "", url.pathname + url.search);
        }
    }, []);

    const connect = useCallback(async () => {
        try {
            const { url } = await getLinkedInAuthUrl();
            window.location.href = url;
        } catch (err) {
            console.error("Failed to get LinkedIn auth URL:", err);
            throw err;
        }
    }, []);

    const postToLinkedIn = useCallback(
        async (content: string, imageUrl?: string) => {
            if (!isConnected) {
                // Redirect to OAuth — user will come back after connecting
                await connect();
                // This line won't be reached since we redirected
                return { success: false, message: "Redirecting to LinkedIn OAuth..." };
            }
            return apiPostToLinkedIn(content, imageUrl);
        },
        [isConnected, connect]
    );

    return { isConnected, isLoading, connect, postToLinkedIn };
}
