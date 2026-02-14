"use client";

import { useMemo } from "react";
import {
    ReactFlow,
    type Node,
    type Edge,
    Position,
    Background,
    BackgroundVariant,
    Controls,
    MiniMap,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

/* ── Section extraction — builds summary labels from markdown ─────── */

interface Section {
    title: string;
    keyPoints: string[];
}

/**
 * Extract the first meaningful sentence/fragment from a block of text.
 * Prefers sentences with numbers/prices/percentages.
 */
/**
 * Extract multiple key points (bullet style) from a block of text.
 * Prefers sentences with numbers/prices/percentages or list items.
 */
function extractKeyPoints(text: string): string[] {
    const cleaned = text
        .replace(/\[\[\d+\]\]\([^)]*\)/g, "") // strip citations
        .replace(/\[\d+\]/g, "")              // strip [1] refs
        .replace(/\*\*/g, "")                 // strip bold markers
        .replace(/`[^`]+`/g, "")              // strip inline code
        .trim();

    if (!cleaned) return [];

    let segments: string[] = [];

    // Check if text is a list
    const isList = /^\s*(?:[-*•]|\d+\.)\s+/.test(cleaned) || cleaned.includes("\n- ") || cleaned.includes("\n* ");

    if (isList) {
        segments = cleaned
            .split(/\r?\n/)
            .map(line => line.replace(/^\s*(?:[-*•]|\d+\.)\s+/, "").trim())
            .filter(line => line.length > 2);
    } else {
        // Treat as paragraph
        const paragraph = cleaned.replace(/\s+/g, " ");
        // Split by punctuation, but try to avoid splitting on "U.S.", "e.g." etc.
        // We look for [.!?] followed by space and an uppercase letter.
        segments = paragraph
            .split(/(?<=[.!?])\s+(?=[A-Z])/)
            .map(s => s.trim())
            .filter(s => s.length > 15); // increased min length to avoid artifacts like "U.S"
    }

    // Filter to reasonably short sentences (under 25 words to be concise but complete)
    const validSegments = segments.filter(s => s.split(" ").length < 25);
    // If we filtered everything out, revert to original segments
    const candidates = validSegments.length > 0 ? validSegments : segments;
    const uniqueSegments = Array.from(new Set(candidates));

    // Prioritize segments with numbers
    const withNumbers = uniqueSegments.filter(s => /\d/.test(s));
    const others = uniqueSegments.filter(s => !withNumbers.includes(s));

    // Select up to 2 points max
    const result: string[] = [];
    result.push(...withNumbers.slice(0, 2));

    if (result.length < 2) {
        result.push(...others.slice(0, 2 - result.length));
    }

    // Default to at least one point if available
    if (result.length === 0 && uniqueSegments.length > 0) {
        result.push(uniqueSegments[0]);
    }

    // Final clean: remove trailing punctuation for bullet format
    return result.map(s => s.replace(/[.,:;]+$/, ""));
}

/**
 * Parse markdown into sections with titles and key data points.
 * Detects: ## Headers, ### Headers, **Bold Headers:**
 */
function extractSections(markdown: string): Section[] {
    // Strip the SUMMARY_FLOW comment if present
    const clean = markdown.replace(/\s*<!--SUMMARY_FLOW:[\s\S]*?-->\s*/, "").trim();
    const lines = clean.split("\n");
    const sections: Section[] = [];
    let currentTitle = "";
    let currentBody = "";

    function pushSection() {
        if (currentTitle && currentBody.trim()) {
            const keyPoints = extractKeyPoints(currentBody);
            if (keyPoints.length > 0) {
                sections.push({ title: currentTitle, keyPoints });
            }
        }
    }

    for (const line of lines) {
        const trimmed = line.trim();

        // Detect section headers
        let headerMatch: RegExpMatchArray | null = null;
        headerMatch = trimmed.match(/^#{2,3}\s+(.+)/);
        if (!headerMatch) headerMatch = trimmed.match(/^\*\*([^*]{3,}?)(?::)?\*\*\s*$/);
        if (!headerMatch) headerMatch = trimmed.match(/^(\d+)\.\s+\*\*([^*]{3,}?)(?::)?\*\*/);

        if (headerMatch) {
            pushSection();
            // Use last capture group (handles "1. **Title:**" pattern)
            currentTitle = (headerMatch[2] || headerMatch[1]).replace(/[*`_#]/g, "").trim();
            currentBody = "";

            // If the line has content after the header (e.g. "**Title:** Some text")
            const afterHeader = trimmed.replace(/^#{2,3}\s+.+/, "")
                .replace(/^\*\*[^*]+?\*\*:?\s*/, "")
                .replace(/^\d+\.\s+\*\*[^*]+?\*\*:?\s*/, "")
                .trim();
            if (afterHeader) currentBody = afterHeader + "\n";
        } else {
            currentBody += trimmed + "\n";
        }
    }
    pushSection();

    // Filter out "Sources" since it's just citations
    return sections.filter(
        (s) => !s.title.toLowerCase().startsWith("source")
    );
}

/* ── Node/Edge builders ─────────────────────────────────────────────── */

const NODE_WIDTH = 350;
const NODE_HEIGHT = 150;
const Y_GAP = 50;

function makeNodes(sections: Section[]): Node[] {
    return sections.map((section, i) => {
        const isFirst = i === 0;
        const isLast = i === sections.length - 1;

        // JSX Label for structured layout
        const label = (
            <div className="flex flex-col w-full h-full">
                <div style={{
                    fontWeight: 700,
                    textAlign: "center",
                    marginBottom: 8,
                    paddingBottom: 6,
                    borderBottom: isFirst || isLast ? "1px solid rgba(255,255,255,0.2)" : "1px solid var(--card-border, #333)"
                }}>
                    {section.title}
                </div>
                <div style={{ textAlign: "left", fontSize: 12, lineHeight: "1.4" }}>
                    {section.keyPoints.map((pt, idx) => (
                        <div key={idx} style={{ display: "flex", marginBottom: 4, alignItems: "flex-start" }}>
                            <span style={{ marginRight: 6, opacity: 0.6, marginTop: 1 }}>•</span>
                            <span>{pt}</span>
                        </div>
                    ))}
                </div>
            </div>
        );

        return {
            id: `n-${i}`,
            position: { x: 0, y: i * (NODE_HEIGHT + Y_GAP) },
            data: { label },
            type: "default",
            sourcePosition: Position.Bottom,
            targetPosition: Position.Top,
            style: {
                width: NODE_WIDTH,
                minHeight: NODE_HEIGHT, // Allow growth
                height: "auto",
                display: "flex", // Keep flex to control padding/layout
                flexDirection: "column",
                alignItems: "stretch", // full width children
                justifyContent: "flex-start",
                textAlign: "left" as const,
                fontSize: 13,
                fontWeight: 400,
                borderRadius: 12,
                padding: "12px 16px",
                border: `1.5px solid ${isFirst || isLast ? "var(--primary, #FF444F)" : "var(--card-border, #2A2A2A)"}`,
                background: isFirst || isLast
                    ? "var(--primary, #FF444F)"
                    : "var(--card, #1A1A1A)",
                color: isFirst || isLast ? "#fff" : "var(--foreground, #EDEDED)",
                boxShadow: isFirst || isLast
                    ? "0 4px 14px rgba(255, 68, 79, 0.3)"
                    : "0 2px 8px rgba(0,0,0,0.2)",
            },
        };
    });
}

function makeEdges(count: number): Edge[] {
    const edges: Edge[] = [];
    for (let i = 0; i < count - 1; i++) {
        edges.push({
            id: `e-${i}`,
            source: `n-${i}`,
            target: `n-${i + 1}`,
            animated: true,
            style: { stroke: "var(--primary, #FF444F)", strokeWidth: 1.5 },
        });
    }
    return edges;
}

/* ── Component ──────────────────────────────────────────────────────── */

interface ChatFlowSummaryProps {
    markdown: string;
}

export default function ChatFlowSummary({ markdown }: ChatFlowSummaryProps) {
    const sections = useMemo(() => extractSections(markdown), [markdown]);
    const nodes = useMemo(() => makeNodes(sections), [sections]);
    const edges = useMemo(() => makeEdges(nodes.length), [nodes.length]);

    // Need at least 2 sections to show a flow
    if (sections.length < 2) return null;

    const flowHeight = sections.length * (NODE_HEIGHT + Y_GAP);

    return (
        <div className="mt-3 rounded-lg border border-[var(--card-border)] overflow-hidden">
            <div className="px-3 py-1.5 border-b border-[var(--card-border)] bg-[var(--background)]">
                <span className="text-[10px] font-semibold uppercase text-[var(--muted)]">
                    📊 Summary
                </span>
            </div>
            <div style={{ height: Math.min(flowHeight + 60, 700), width: "100%" }}>
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    fitView
                    fitViewOptions={{ padding: 0.3 }}
                    nodesDraggable={true}
                    nodesConnectable={false}
                    elementsSelectable={true}
                    zoomOnScroll={true}
                    zoomOnPinch={true}
                    zoomOnDoubleClick={true}
                    panOnDrag={true}
                    panOnScroll={true}
                    minZoom={0.3}
                    maxZoom={2}
                    proOptions={{ hideAttribution: true }}
                >
                    <Background variant={BackgroundVariant.Dots} gap={16} size={0.5} color="var(--muted, #555)" />
                    <Controls
                        showInteractive={false}
                        style={{ background: "var(--card, #1A1A1A)", border: "1px solid var(--card-border, #2A2A2A)", borderRadius: 8 }}
                    />
                    <MiniMap
                        nodeColor={(n) => n.style?.background as string || "#333"}
                        maskColor="rgba(0,0,0,0.6)"
                        style={{ background: "var(--background, #0E0E0E)", border: "1px solid var(--card-border, #2A2A2A)", borderRadius: 8 }}
                    />
                </ReactFlow>
            </div>
        </div>
    );
}

/** Strip the hidden SUMMARY_FLOW comment (if present) from displayed text. */
export function stripSummaryFlow(markdown: string): string {
    return markdown.replace(/\s*<!--SUMMARY_FLOW:[\s\S]*?-->\s*/, "").trim();
}
