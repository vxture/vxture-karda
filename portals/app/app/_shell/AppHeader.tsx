"use client";
import {integration} from "../_i18n/messages/integration";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Icon,
  ShellBrand,
  ShellFullscreenToggle,
  ShellHeader,
  ShellIconButton,
  ShellIconGroup,
  ShellLauncher,
  ShellPanelSlots,
  ShellPreferencePanel,
  ShellSearchBox,
  ShellUserMenu,
  useTheme,
} from "@vxture/design-system";
import { BRAND } from "@karda/shared/brand";
import { getSession, loginHref, type SessionUser } from "../_lib/api";
import { NAV_ITEMS, PORTAL_FULLSCREEN_ID, activeNavKey, portalDestination } from "./nav";
import { isLocale, useLocale } from "./locale";
import { useMessages } from "../_i18n/useMessages";
import { common } from "../_i18n/messages/common";
import { shell } from "../_i18n";
import OperaTag from "../kb/workbench/opera-tag";
import type {KnowledgeShellIdentity} from "../kb/workbench/context";
import Link from "next/link";
import { ScopePanel } from "./ScopePanel";
import { ROLE_LABEL_KEY } from "./roles";
import { sessionRole } from "../_lib/session";

// The unified product header (owner, 2026-08-21). Structure follows the
// arda-header shell: launcher + brand + menu area (left) / search (center slot,
// pushed to the tool edge) / system icons + user menu (right).
//
// The container is the DS `ShellHeader` (design-ui layout) rather than a
// hand-rolled <header>: it owns the height token and the SHELL MATERIAL, and
// that material is a deliberate DS rule (ShellLayout.tsx header note) - header,
// popovers and cards all sit on `--card` while the page body is one step
// darker, so the layers separate by colour + `shadow-sticky`, NEVER by a
// hairline border. The previous `border-b border-border bg-background` did the
// opposite on both counts: same colour as the body, separated by a rule.
// Height stays `md` = --spacing-header-md = 12 * 4px = 48px.
//
// Preferences (theme / density / font size / language) live in the user
// panel's settings section via ShellPreferencePanel. Theme + density + font
// size are DS-managed (useTheme, persisted under the DS contract keys);
// language is the shell-local LocaleProvider (zh-CN default).

const LOCALE_OPTIONS = [
  // i18n-allow: a language picker names each language in its OWN script -
  // 简体中文 stays 简体中文 for an English reader, the way Deutsch stays
  // Deutsch for a Chinese one. Translating it is the bug, not leaving it.
  { locale: "zh-CN" as const, nativeName: "简体中文" },
  { locale: "en-US" as const, nativeName: "English" },
];

export function AppHeader({
  knowledge,
  pending = 0,
  hubOpen = false,
  onToggleHub = () => {},
}: {
  knowledge?:KnowledgeShellIdentity;
  /** 待裁决 count for the agent-dock badge (red, shown when dock closed). */
  pending?: number;
  hubOpen?: boolean;
  onToggleHub?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const params=useSearchParams();const workforce=knowledge?.context.realm==='workforce';
  const destination=(key:string,href:string)=>knowledge?portalDestination(key,knowledge.context.realm,params.get("id")?{id:params.get("id")!}:{}):href;
  const logoutForm = useRef<HTMLFormElement>(null);
  const { mode, setMode, density, setDensity, fontSize, setFontSize } = useTheme();
  const { locale, setLocale } = useLocale();
  const m = useMessages(shell);
  const c = useMessages(common);
  // The DS preference panel takes every label as a prop - DS 8.0.0 has no
  // locale context and will not acquire one, so the whole panel is translated
  // at this call site.
  const prefLabels = useMemo(
    () => ({
      title: m.prefTitle,
      locale: m.prefLanguage,
      theme: m.prefTheme,
      density: m.prefDensity,
      fontSize: m.prefFontSize,
      themeOptions: { light: m.themeLight, dark: m.themeDark, system: m.themeSystem },
      densityOptions: { compact: m.densityCompact, default: m.densityDefault, comfortable: m.densityComfortable },
      fontSizeOptions: { small: m.sizeSmall, default: m.sizeDefault, large: m.sizeLarge },
    }),
    [m],
  );
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const im=useMessages(integration);
  const [panel,setPanel]=useState<"help"|"notifications"|"settings"|null>(null);
  const [searchItems,setSearchItems]=useState<{id:string;name:string;href:string}[]>([]);
  const [searchError,setSearchError]=useState(false);
  useEffect(()=>{const ac=new AbortController();setSearchItems([]);setSearchError(false);if(!query.trim()||workforce)return;const timer=setTimeout(()=>{fetch("/api/workspace/search?q="+encodeURIComponent(query),{cache:"no-store",signal:ac.signal}).then(async r=>{if(!r.ok)throw Error();const b=await r.json();if(!ac.signal.aborted)setSearchItems(b.items??[]);}).catch(()=>{if(!ac.signal.aborted)setSearchError(true);});},200);return()=>{clearTimeout(timer);ac.abort();};},[query,pathname,knowledge]);

  useEffect(() => {
    if(workforce){setSessionLoaded(true);return;}
    getSession()
      .then((s) => setUser(s.authenticated ? (s.user ?? null) : null))
      .catch(() => setUser(null))
      .finally(() => setSessionLoaded(true));
  }, [workforce]);

  const active = activeNavKey(pathname ?? "/");

  const searchGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Matching is done on the RESOLVED label, so search follows the language
    // the reader is actually looking at - typing "channels" finds 供给通道 in
    // en-US and typing 通道 finds it in zh-CN, rather than one of the two
    // always missing.
    const pages = NAV_ITEMS.map((n) => ({
      key: n.key,
      label: m[n.labelKey],
      description: m[n.descKey],
      icon: n.icon,
      onSelect: () => router.push(destination(n.key,n.href)),
    })).filter((n) => !q || n.label.toLowerCase().includes(q));
    const actions = [
      {
        key: "bench",
        label: m.subBench,
        description: m.benchDesc,
        icon: "sparkles" as const,
        onSelect: () => router.push(destination("bench","/bench")),
      },
      {
        key: "console",
        label: m.kbConsole,
        description: m.kbConsoleDesc,
        icon: "folder-open" as const,
        onSelect: () => router.push(destination("assets","/assets/new")),
      },
    ].filter((a) => !q || a.label.toLowerCase().includes(q));
    const groups = [];
    if (pages.length) groups.push({ key: "pages", heading: m.groupPages, items: pages });
    if (actions.length) groups.push({ key: "actions", heading: m.groupActions, items: actions });
    if(searchItems.length)groups.unshift({key:"assets",heading:im.assets,items:searchItems.map(k=>({key:k.id,label:k.name,description:im.assets,icon:"folder-open" as const,onSelect:()=>router.push(k.href)}))});
    return groups;
  }, [query, router, m, im.assets, searchItems]);

  const displayName = user ? im.localUser : m.signedOut;
  const roleLabel = m[ROLE_LABEL_KEY[sessionRole(user)]];

  // Domain navigation lives in the 导航栏 cards, so the 顶栏 keeps only
  // launcher + brand - two navs must not coexist.
  const leading = (
    <>
      {/* 导航栏的收放不再从顶栏遥控(owner 2026-08-31):DS 标准导航自带
          收放控件,顶栏那颗 sidebar 图标自 KD-225/KD-226 起就是同一状态的
          第二个开关——两个开关摆两处,读者要猜它们是不是一回事。撤掉后
          顶栏回到「launcher + 品牌」,收放归导航栏自己。 */}
      <ShellLauncher
        buttonLabel={m.launcherLabel}
        panelLabel={m.launcherPanel}
        items={NAV_ITEMS.map((n) => ({
          key: n.key,
          icon: n.icon,
          label: m[n.labelKey],
          description: m[n.descKey],
          active: n.key === active,
        }))}
        onSelect={(key) => {
          const item = NAV_ITEMS.find((n) => n.key === key);
          if (item) router.push(destination(item.key,item.href));
        }}
      />
      <ShellBrand href={destination("home","/")} label={BRAND.shortName} logoSrc="/brand/vxture-logo.png" />
      {workforce&&<OperaTag/>}
      <span className="h-lg w-px bg-border" aria-hidden="true" />
      <ScopePanel user={user} knowledge={knowledge}/>
    </>
  );

  // Trailing follows the Console header's three blocks, gap-md between them,
  // gap-2xs inside a group: [助手] · [系统工具组] · [账户]. Do not fold the
  // assistant into the icon group - it is its own block, one size larger.
  const preferencePanel = <ShellPreferencePanel
              locale={locale}
              localeOptions={LOCALE_OPTIONS}
              theme={mode}
              density={density}
              fontSize={fontSize}
              showDensity
              showFontSize
              labels={prefLabels}
              // The DS panel hands back a bare string (its locale list is open);
              // re-narrow before it reaches shell state.
              onLocaleChange={(next) => {
                if (isLocale(next)) setLocale(next);
              }}
              onThemeChange={(t) => setMode(t)}
              onDensityChange={setDensity}
              onFontSizeChange={setFontSize}
            />;
  const trailing = (
    <div className="flex items-center gap-md">
      <form ref={logoutForm} action="/auth/logout" method="post" hidden />
      {/* 助手:独立入口,比工具组图标大一号(md=20px vs sm=16px)。收起时
          红底角标标明待办数(owner 2026-08-24)。 */}
      <span className="relative">
        <ShellIconButton icon="sparkles" label={m.agentName} active={hubOpen} onClick={onToggleHub}>
          <Icon name="sparkles" size="md" className="text-ai-text" />
        </ShellIconButton>
        {pending > 0 && !hubOpen && (
          <span
            aria-label={m.pendingBadge(pending)}
            className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-destructive px-2xs font-mono text-code-sm font-semibold text-white"
          >
            {pending}
          </span>
        )}
      </span>
      {/* 系统工具四元:全屏 / 帮助 / 通知 / 设置。全屏领头(owner 2026-08-24)——
          它作用于当前视图,与后面三个"打开别处"的入口不是一类。

          目标是 SHELL 根(PORTAL_FULLSCREEN_ID),不再是内容区(owner
          2026-08-25):全屏留下的是整个应用——顶栏 + 工作区——而不是把内容
          单独摘出来放大。因此必须走 native:shell 根本来就是 h-screen,伪全屏
          对它是空操作,唯一还能收回的是浏览器自己的边框,只有 Fullscreen API
          拿得到。背景由 DS 的 `:fullscreen` 规则给,不必在这里补——原生全屏
          的元素默认合成在黑底上,少了它整屏会是黑框。 */}
      <ShellIconGroup label={m.system}>
        <ShellFullscreenToggle
          targetId={PORTAL_FULLSCREEN_ID}
          mode="native"
          enterLabel={m.fullscreen}
          exitLabel={m.exitFullscreen}
        />
        <ShellIconButton icon="help" label={m.help} onClick={()=>setPanel(panel==="help"?null:"help")} />
        <ShellIconButton icon="bell" label={m.notifications} onClick={()=>setPanel(panel==="notifications"?null:"notifications")} />
        <ShellIconButton icon="settings" label={m.settings} onClick={()=>setPanel(panel==="settings"?null:"settings")} />
      </ShellIconGroup>
      {workforce?<Link href="/operations">{knowledge?.context.team}</Link>:<ShellUserMenu
          user={{
            displayName,
            uniqueLine: user?.activeWorkspace ? m.workspaceLabel(user.activeWorkspace.slice(0, 8)) : undefined,
            statusTag: sessionLoaded && user ? { label: m.signedIn, verified: true } : undefined,
          }}
          openLabel={m.account}
          online={Boolean(user)}
          settings={
            preferencePanel
          }
          // Role slots, same grammar as the Console user panel: the earned
          // slot lights up, the rest stay locked rather than inventing a level.
          extras={
            <ShellPanelSlots
              label={m.tier}
              leadIcon="medal"
              lead="row"
              slots={[
                { key: "role", icon: "user", label: m.roleLine(roleLabel), earned: Boolean(user) },
                { key: "level", icon: "star", label: m.locked },
                { key: "slot-3", icon: "medal", label: m.locked },
              ]}
            />
          }
          links={
            user
              ? [{ key: "assets", label: m.newAsset, href: "/assets/new", icon: "folder-open" as const }]
              : [{ key: "login", label: c.signIn, href: loginHref(pathname ?? "/"), icon: "user" as const }]
          }
          actions={
            user
              ? [
                  {
                    key: "switch-user",
                    label: m.switchAccount,
                    icon: "user-switch" as const,
                    onClick: () => {
                      logoutForm.current?.requestSubmit();
                    },
                  },
                  {
                    key: "sign-out",
                    label: m.signOut,
                    icon: "sign-out" as const,
                    danger: true,
                    onClick: () => {
                      logoutForm.current?.requestSubmit();
                    },
                  },
                ]
              : []
          }
        />}
    </div>
  );

  return (
    <>
    {panel&&<section role="dialog" aria-modal="false" aria-label={panel==="settings"?im.preferences:panel==="help"?im.help:im.notifications} onKeyDown={e=>{if(e.key==="Escape")setPanel(null);}} className="fixed right-4 top-14 z-50 max-h-[80vh] w-[min(30rem,90vw)] overflow-auto rounded-lg border border-border bg-card p-lg shadow-lg"><button type="button" onClick={()=>setPanel(null)}>{im.close}</button><h2>{panel==="settings"?im.preferences:panel==="help"?im.help:im.notifications}</h2>{panel==="settings"?preferencePanel:<><p>{panel==="help"?im.helpText:im.notificationHint}</p>{panel==="notifications"&&<p>{im.review}: {pending}</p>}<ul><li><a href={destination("assets","/assets")}>{im.assets}</a></li><li><a href={destination("tasks","/pipeline")}>{im.tasks}</a></li><li><a href={destination("queue","/evaluation/queue")}>{im.review}</a></li></ul></>}</section>}
    <ShellHeader
      height="md"
      // Translucent over the product backdrop (owner 2026-08-24): the wash
      // reads through every panel. backdrop-blur keeps the header legible
      // while content scrolls beneath it.
      className="bg-card/70 backdrop-blur-sm"
      // The search is a tool, not the visual focus of this product's header -
      // the four functional domains are. `end` reads the header as "identity
      // left, tools right" and groups the search with the right-hand cluster.
      centerAlign="end"
      leading={leading}
      center={
        <div className="w-[18rem] max-w-[40vw]">
          <ShellSearchBox
            query={query}
            onQueryChange={setQuery}
            groups={searchGroups}
            labels={{ placeholder: m.searchPlaceholder, empty: searchError ? im.searchUnavailable : m.searchEmpty, resultsLabel: m.searchResults }}
          />
        </div>
      }
      trailing={trailing}
    />
    </>
  );
}
