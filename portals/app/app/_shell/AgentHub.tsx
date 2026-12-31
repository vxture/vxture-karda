"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, Icon, ShellIconButton } from "@vxture/design-system";
import type { ShellData } from "../kb/demo/shell-types";
import { useMessages } from "../_i18n/useMessages";
import { shell as shellMessages } from "../_i18n/messages/shell";
import type { AgentProposal } from "../kb/demo/pipeline-types";

// 智枢 (agent hub) - the right pane of the shell body: the cross-page
// DECISION queue, nothing else (page-specific explanatory cards stay in the
// 内容区). Human acts, or hands the item to the agent. Collapses INTO the
// 顶栏: when closed the header's ai icon carries the red pending badge and
// reopens it. Shell vocabulary is defined once at the top of NavPane.tsx.
//
// TYPOGRAPHY: DS roles only, 14px baseline (`*-md` tier), same rule as the
// 导航栏 - see the note at the top of NavPane.tsx for why (font-size
// preference only moves the roles) and for the `leading-none` trap.
// 12px (`*-sm` / `text-overline`) is reserved for badges and section eyebrows.
//
// Frame (owner 2026-08-25): a 400px pane with a FIXED head and a FIXED foot -
// the identity line and the one bulk action never scroll away - and a
// scrolling middle of collapsible section cards. Widened from 320px so the
// the agent hub is a working surface rather than a summary strip; the cost is paid by
// the 内容区, which loses those 80px (see 130-portal-shell.md section 3).
// Scrollbars are hidden product-wide now, so this pane no longer says so
// itself.
//
// The pane adds NO padding at its outer edge - the window margin owns that.
// Its inner sections do pad, which is a different thing: this is a surfaced
// panel, and a surface without inner padding puts text on its own border.

// **这个键不跟着改名走。** 它是与浏览器的契约,不是一个名字:改掉等于把所有人
// 已经收起的分区重置回展开。命名陈旧的代价是读代码时多想一秒,重置状态的代价
// 是每个用户的一次困惑。
const OPEN_KEY = "karda-shell-dock-closed";

const TAG_CLASS: Record<AgentProposal["kind"], string> = {
  conflict: "bg-warning-muted/50 text-warning-text",
  preverify: "bg-success-muted/50 text-success-text",
  fix: "bg-primary-muted/50 text-primary-text",
};

/** One collapsible block inside the agent hub: eyebrow + count, body below. */
function HubSection({
  id,
  label,
  count,
  tone,
  open,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  count?: number;
  tone?: string;
  open: boolean;
  onToggle: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-primary/[0.06] bg-gradient-to-b from-card/60 to-card/20 dark:border-primary/10">
      <button
        onClick={() => onToggle(id)}
        aria-expanded={open}
        className="flex min-h-control-md items-center gap-sm px-sm text-left"
      >
        {/* text-overline IS the DS role for a tracked-out section eyebrow -
            it lands the size, the semibold and the wider tracking at once. */}
        <span className="flex-1 text-overline text-muted-foreground">{label}</span>
        {count !== undefined && (
          <span className={`font-mono text-code-md ${tone ?? "text-foreground"}`}>{count}</span>
        )}
        <Icon
          name={open ? "chevron-up" : "chevron-down"}
          size="xs"
          className="text-muted-foreground/60"
        />
      </button>
      {open && <div className="flex flex-col gap-sm px-sm pb-sm">{children}</div>}
    </div>
  );
}

export function AgentHub({ shell, onClose, destination = href => href }: { shell: ShellData | null; onClose: () => void; destination?: (href:string)=>string }) {
  const m = useMessages(shellMessages);
  const s = shell?.agent;
  const [closed, setClosed] = useState<Set<string>>(() => new Set());

  // Read after mount only - localStorage does not exist during SSR, so the
  // first frame must match the server (every section open, the default).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(OPEN_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setClosed(new Set(parsed));
    } catch {
      // Storage unavailable: stay with everything open.
    }
  }, []);

  const toggle = useCallback((id: string) => {
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
      } catch {
        // Best-effort persistence only.
      }
      return next;
    });
  }, []);

  const isOpen = (id: string) => !closed.has(id);

  return (
    // DS 标准停靠列(owner 2026-08-31,随外包裹层一起退役的还有浮卡外皮):
    // 智枢是 panel over the page,这正是 ShellDock 的定义——narrow 档 420px、
    // 左发丝线、card 面、overlay 阴影,贴右缘全高。半透明渐变随浮卡形制退役:
    // 悬在页面之上的面板要不透明,背景穿透只属于「页面本身」的地面。
    // Fixed head / scrolling middle / fixed foot.
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-sm border-b border-primary/[0.08] px-md py-sm dark:border-primary/10">
        <Icon name="sparkles" size="sm" className="text-ai-text" />
        <span className="flex min-w-0 flex-1 items-baseline gap-xs">
          <span className="truncate text-title-sm">{m.agentName}</span>
          {/* 中文 tag 只在中文界面出现:英文目录里 `hubTag` 是空串,这里据此不画。
              名字本身不翻——它是产品名。 */}
          {m.hubTag ? (
            <span className="shrink-0 rounded-sm bg-primary/[0.1] px-2xs py-[1px] text-body-sm text-primary-text">
              {m.hubTag}
            </span>
          ) : null}
        </span>
        {s?.demo === true && <span className="size-2xs rounded-full bg-success" aria-label={m.hubOnDuty} />}
        {/* Ghost icon button, the DS shell idiom - no boxed background. */}
        <ShellIconButton icon="chevron-right" label={m.hubCollapse} onClick={onClose} />
      </div>

      {!s ? (
        <div className="flex flex-1 items-center justify-center text-body-md text-muted-foreground">
          <Icon name="spinner" size="xs" className="mr-2 animate-spin" />
          {m.hubConnecting}
        </div>
      ) : (
        <>
          <div className="flex min-h-0 flex-1 flex-col gap-sm overflow-y-auto px-md py-md">
            <HubSection
              id="pending"
              label={m.hubPending}
              count={s.pending}
              tone="text-warning-text"
              open={isOpen("pending")}
              onToggle={toggle}
            >
              {s.proposals.map((p) => {
                const warn = p.kind === "conflict";
                return (
                  <div
                    key={p.id}
                    className={`flex flex-col gap-xs rounded-lg border px-sm py-sm ${
                      warn
                        ? "border-warning-border/40 bg-gradient-to-b from-warning-muted/30 to-warning-muted/10"
                        : "border-primary/[0.08] bg-gradient-to-b from-card/50 to-card/20 dark:border-primary/10"
                    }`}
                  >
                    <span className="flex items-center gap-sm">
                      <span className={`rounded px-xs py-[1px] font-mono text-code-sm ${TAG_CLASS[p.kind]}`}>{p.tag}</span>
                      <span className="text-title-sm">{p.title}</span>
                    </span>
                    <span className="text-body-md text-muted-foreground">
                      {p.body}
                      <span className="text-foreground">{p.strong}</span>
                    </span>
                    <span className="flex gap-sm">
                      <Button variant="outline" size="sm">
                        {p.secondaryAction}
                      </Button>
                      <Button size="sm">{p.primaryAction}</Button>
                    </span>
                  </div>
                );
              })}
              {s.pending === 0 && s.proposals.length === 0 && (
                <p className="text-body-md text-muted-foreground">{m.hubNoPending}</p>
              )}
              {s.pending > s.proposals.length && (
                <Link href={destination("/pipeline")} className="text-center text-body-md text-primary">
                  {m.hubRest(s.pending - s.proposals.length)}
                </Link>
              )}
            </HubSection>

            {s.alert && (
              <HubSection
                id="alert"
                label={m.hubAlert}
                count={1}
                tone="text-destructive-text"
                open={isOpen("alert")}
                onToggle={toggle}
              >
                <span className="flex items-start gap-sm text-body-md text-muted-foreground">
                  <Icon name="warning" size="sm" className="mt-[2px] shrink-0 text-warning-text" />
                  <span>
                    {s.alert.text},
                    <Link href={destination(s.alert.href)} className="text-primary">
                      {m.hubGoHandle}
                    </Link>
                  </span>
                </span>
              </HubSection>
            )}

            <HubSection
              id="activity"
              label={m.hubActivity}
              open={isOpen("activity")}
              onToggle={toggle}
            >
              <div className="flex flex-col gap-sm text-body-md text-muted-foreground">
                {s.activity.map((a, i) => (
                  <span key={i} className="flex gap-sm">
                    <span className="shrink-0 font-mono text-code-md text-muted-foreground/70">{a.time}</span>
                    <span>
                      {a.agent && <span className="text-ai-text">{a.agent} </span>}
                      {a.text}
                    </span>
                  </span>
                ))}
                {s.activity.length === 0 && <p>{m.hubNoActivity}</p>}
              </div>
            </HubSection>
          </div>

          {/* Fixed foot: the one bulk action must always be reachable. */}
          {s.demo === true && <div className="shrink-0 border-t border-primary/[0.08] px-md py-sm dark:border-primary/10">
            <button className="flex w-full items-center justify-center gap-sm rounded-lg border border-ai-border/40 bg-ai-muted/30 px-md py-sm text-label-md text-ai-text transition-colors duration-fast ease-standard hover:bg-ai-muted/50">
              <Icon name="sparkles" size="sm" />
              {m.hubDelegate}
            </button>
          </div>}
        </>
      )}
    </div>
  );
}
