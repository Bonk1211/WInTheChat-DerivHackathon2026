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
    keyPoint: string;
}

/**
 * Extract the first meaningful sentence/fragment from a block of text.
 * Prefers sentences with numbers/prices/percentages.
 */
function extractKeyPoint(text: string): string {
    const cleaned = text
        .replace(/\[\[\d+\]\]\([^)]*\)/g, "") // strip citations
        .replace(/\[\d+\]/g, "")              // strip [1] refs
        .replace(/\*\*/g, "")                 // strip bold markers
        .replace(/`[^`]+`/g, "")              // strip inline code
        .trim();

    // Try to find a sentence with a number (most informative)
    const sentences = cleaned.split(/(?<=[.!?])\s+/);
    const withNumber = sentences.find((s) => /\$[\d,.]+|[\d,.]+%|\d{2,}/.test(s));
    if (withNumber) return withNumber.trim();

    // Fall back to first sentence
    if (sentences[0]) return sentences[0].trim();

    return "";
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
            const keyPoint = extractKeyPoint(currentBody);
            if (keyPoint) {
                sections.push({ title: currentTitle, keyPoint });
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
        const label = `${section.title}\n${section.keyPoint}`;

        return {
            id: `n-${i}`,
            position: { x: 0, y: i * (NODE_HEIGHT + Y_GAP) },
            data: { label },
            type: "default",
            sourcePosition: Position.Bottom,
            targetPosition: Position.Top,
            style: {
                width: NODE_WIDTH,
                minHeight: NODE_HEIGHT,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center" as const,
                fontSize: 13,
                lineHeight: "1.4",
                fontWeight: isFirst || isLast ? 600 : 400,
                borderRadius: 10,
                padding: "10px 16px",
                whiteSpace: "pre-line" as const,
                border: `1.5px solid ${isFirst || isLast ? "var(--primary, #FF444F)" : "var(--card-border, #2A2A2A)"}`,
                background: isFirst || isLast
                    ? "var(--primary, #FF444F)"
                    : "var(--card, #1A1A1A)",
                color: isFirst || isLast ? "#fff" : "var(--foreground, #EDEDED)",
                boxShadow: isFirst || isLast
                    ? "0 2px 12px rgba(255, 68, 79, 0.25)"
                    : "0 1px 4px rgba(0,0,0,0.2)",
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
