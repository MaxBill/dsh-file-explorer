window.__ModuleLoader__.load({
  id: "@maxbill/dsh-file-explorer",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    "use strict";

    var React = require("react");
    var ReactDOM = null;
    try { ReactDOM = require("react-dom"); } catch (error) {}
    var portalToBody = function (node) {
      return node && ReactDOM && ReactDOM.createPortal ? ReactDOM.createPortal(node, document.body) : node;
    };
    var h = React.createElement;
    var Fragment = React.Fragment;
    var useCallback = React.useCallback;
    var useEffect = React.useEffect;
    var useMemo = React.useMemo;
    var useRef = React.useRef;
    var useState = React.useState;
    var useLayoutEffect = React.useLayoutEffect || React.useEffect;

    /** xterm is loaded from the host once, on first use. */
    var xtermPromise = null;
    function loadXterm() {
      if (xtermPromise) return xtermPromise;
      xtermPromise = new Promise(function (resolve, reject) {
        if (window.Terminal) { resolve(window.Terminal); return; }
        var css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = API + "/vendor?name=xterm.css";
        document.head.appendChild(css);
        var script = document.createElement("script");
        script.src = API + "/vendor?name=xterm.js";
        script.onload = function () {
          if (!window.Terminal) { xtermPromise = null; reject(new Error("xterm did not register")); return; }
          // Canvas keeps CJK fallback glyphs on the cell grid; the DOM renderer
          // drifts and breaks column alignment such as ls output.
          var addon = document.createElement("script");
          addon.src = API + "/vendor?name=xterm-canvas.js";
          addon.onload = function () { resolve(window.Terminal); };
          addon.onerror = function () { resolve(window.Terminal); };
          document.head.appendChild(addon);
        };
        script.onerror = function () { xtermPromise = null; reject(new Error("xterm failed to load")); };
        document.head.appendChild(script);
      });
      return xtermPromise;
    }

    /** Terminal metrics: one fixed size, the theme follows the app. */
    var TERM_FONT_SIZE = 12;
    var TERM_LINE_HEIGHT = 1.5;
    var TERM_THEMES = {
      light: { background: "#ffffff", foreground: "#1b1b1b", cursor: "#3b6cf6", selectionBackground: "rgba(59, 108, 246, .22)" },
      dark: { background: "#1f1f1f", foreground: "#e6edf3", cursor: "#7aa2ff", selectionBackground: "rgba(122, 162, 255, .3)" },
    };

    /** Is the page dark, honouring the explicit theme preference first. */
    function pageIsDark(prefs) {
      var mode = prefs && prefs.theme;
      if (mode === "dark") return true;
      if (mode === "light") return false;
      return termIsDark();
    }

    /** Named terminal colour schemes (xterm theme objects). */
    /** Terminal chrome: background and default text always follow the plugin theme. */
    var TERM_BASE = {
      light: {
        background: "#ffffff", foreground: "#1b1b1b",
        ansi: ["#24292f", "#cf222e", "#116329", "#7d4e00", "#0969da", "#8250df", "#1b7c83", "#6e7781",
          "#57606a", "#a40e26", "#1a7f37", "#9a6700", "#218bff", "#a475f9", "#3192aa", "#8c959f"],
      },
      dark: {
        background: "#1f1f1f", foreground: "#e6edf3",
        ansi: ["#484f58", "#ff7b72", "#3fb950", "#d29922", "#58a6ff", "#bc8cff", "#39c5cf", "#b1bac4",
          "#6e7681", "#ffa198", "#56d364", "#e3b341", "#79c0ff", "#d2a8ff", "#56d4dd", "#f0f6fc"],
      },
    };
    var TERM_SLOT_KEYS = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white",
      "brightBlack", "brightRed", "brightGreen", "brightYellow", "brightBlue", "brightMagenta", "brightCyan", "brightWhite"];

    /**
     * Text colour themes: only the 16 ANSI slots change, the terminal background
     * always follows the plugin light/dark theme.
     */
    var TERM_TEXT_THEMES = [
      { id: "auto", name: "跟随主题", en: "Follow theme", ansi: null },
      { id: "night", name: "夜晚", en: "Night", ansi: ["#090300", "#db2d20", "#01a252", "#fded02", "#01a0e4", "#a16a94", "#b5e4f4", "#a5a2a2", "#5c5855", "#e8bbd0", "#3a3432", "#4a4543", "#807d7c", "#d6d5d4", "#cdab53", "#f7f7f7"] },
      { id: "adventuretime", name: "冒险时间", en: "AdventureTime", ansi: ["#050404", "#bd0013", "#4ab118", "#e7741e", "#0f4ac6", "#665993", "#70a598", "#f8dcc0", "#4e7cbf", "#fc5f5a", "#9eff6e", "#efc11a", "#1997c6", "#9b5953", "#c8faf4", "#f6f5fb"] },
      { id: "afterglow", name: "余晖", en: "Afterglow", ansi: ["#151515", "#ac4142", "#7e8e50", "#e5b567", "#6c99bb", "#9f4e85", "#7dd6cf", "#d0d0d0", "#505050", "#ac4142", "#7e8e50", "#e5b567", "#6c99bb", "#9f4e85", "#7dd6cf", "#f5f5f5"] },
      { id: "alienblood", name: "外星人之血", en: "AlienBlood", ansi: ["#112616", "#7f2b27", "#2f7e25", "#717f24", "#2f6a7f", "#47587f", "#327f77", "#647d75", "#3c4812", "#e08009", "#18e000", "#bde000", "#00aae0", "#0058e0", "#00e0c4", "#73fa91"] },
      { id: "argonaut", name: "阿尔戈英雄", en: "Argonaut", ansi: ["#232323", "#ff000f", "#8ce10b", "#ffb900", "#008df8", "#6d43a6", "#00d8ff", "#dddddd", "#444444", "#ff2740", "#abe15b", "#ffd242", "#0092ff", "#9a5feb", "#67fff0", "#ffffff"] },
      { id: "arthur", name: "亚瑟王", en: "Arthur", ansi: ["#3d352a", "#cd5c5c", "#86af3b", "#e8ae5b", "#6495ed", "#b37fb0", "#87ceeb", "#d1c3a3", "#554a3d", "#8f4b4b", "#86af3b", "#e8ae5b", "#87ceeb", "#b37fb0", "#87ceeb", "#e8dcc4"] },
      { id: "dracula", name: "德古拉", en: "Dracula", ansi: ["#21222c", "#ff5555", "#50fa7b", "#f1fa8c", "#bd93f9", "#ff79c6", "#8be9fd", "#f8f8f2", "#6272a4", "#ff6e6e", "#69ff94", "#ffffa5", "#d6acff", "#ff92df", "#a4ffff", "#ffffff"] },
      { id: "nord", name: "北境", en: "Nord", ansi: ["#3b4252", "#bf616a", "#a3be8c", "#ebcb8b", "#81a1c1", "#b48ead", "#88c0d0", "#e5e9f0", "#4c566a", "#bf616a", "#a3be8c", "#ebcb8b", "#81a1c1", "#b48ead", "#8fbcbb", "#eceff4"] },
      { id: "tokyo", name: "东京夜", en: "Tokyo Night", ansi: ["#15161e", "#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#a9b1d6", "#414868", "#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#c0caf5"] },
      { id: "gruvbox", name: "格鲁布", en: "Gruvbox", ansi: ["#282828", "#fb4934", "#b8bb26", "#fabd2f", "#83a598", "#d3869b", "#8ec07c", "#ebdbb2", "#928374", "#fb4934", "#b8bb26", "#fabd2f", "#83a598", "#d3869b", "#8ec07c", "#fbf1c7"] },
      { id: "catppuccin", name: "猫布奇诺", en: "Catppuccin", ansi: ["#45475a", "#f38ba8", "#a6e3a1", "#f9e2af", "#89b4fa", "#f5c2e7", "#94e2d5", "#bac2de", "#585b70", "#f38ba8", "#a6e3a1", "#f9e2af", "#89b4fa", "#f5c2e7", "#94e2d5", "#a6adc8"] },
      { id: "solarized", name: "日光", en: "Solarized", ansi: ["#073642", "#dc322f", "#859900", "#b58900", "#268bd2", "#d33682", "#2aa198", "#eee8d5", "#002b36", "#cb4b16", "#586e75", "#657b83", "#839496", "#6c71c4", "#93a1a1", "#fdf6e3"] },
      { id: "onedark", name: "一号暗色", en: "One Dark", ansi: ["#282c34", "#e06c75", "#98c379", "#e5c07b", "#61afef", "#c678dd", "#56b6c2", "#abb2bf", "#5c6370", "#e06c75", "#98c379", "#e5c07b", "#61afef", "#c678dd", "#56b6c2", "#ffffff"] },
      { id: "rosepine", name: "玫瑰松林", en: "Rose Pine", ansi: ["#191724", "#eb6f92", "#31748f", "#f6c177", "#9ccfd8", "#c4a7e7", "#ebbcba", "#e0def4", "#6e6a86", "#eb6f92", "#31748f", "#f6c177", "#9ccfd8", "#c4a7e7", "#ebbcba", "#e0def4"] },
    ];
    var TERM_TEXT_MAP = {};
    for (var termTextIndex = 0; termTextIndex < TERM_TEXT_THEMES.length; termTextIndex += 1) {
      TERM_TEXT_MAP[TERM_TEXT_THEMES[termTextIndex].id] = TERM_TEXT_THEMES[termTextIndex];
    }

    /** #rrggbb -> rgba(...). */
    function termRgba(hex, alpha) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
      if (!m) return "rgba(59, 108, 246, " + alpha + ")";
      var n = parseInt(m[1], 16);
      return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + alpha + ")";
    }

    /** Alias kept for the terminal chrome tint. */
    function termTint(hex, alpha) { return termRgba(hex, alpha); }

    /** The plugin accent used for the cursor. */
    function termAccent(prefs) {
      return /^#[0-9a-f]{6}$/i.test(prefs && prefs.accent ? prefs.accent : "") ? prefs.accent : "#3b6cf6";
    }

    /** Relative luminance of a #rrggbb colour. */
    function termLum(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
      if (!m) return 0;
      var n = parseInt(m[1], 16);
      var channel = function (v) {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
    }

    /** Keep a slot readable on the current light/dark terminal background. */
    function termInkFor(hex, dark) {
      var hsv = hexToHsv(hex);
      if (!hsv) return hex;
      var bg = dark ? "#1f1f1f" : "#ffffff";
      var bgLum = termLum(bg);
      var out = hex;
      var v = hsv.v;
      for (var step = 0; step < 10; step += 1) {
        var lum = termLum(out);
        var ratio = (Math.max(lum, bgLum) + 0.05) / (Math.min(lum, bgLum) + 0.05);
        if (ratio >= 4.2) break;
        v = dark ? Math.min(1, v + 0.07) : Math.max(0, v - 0.07);
        out = hsvToHex(hsv.h, hsv.s, v);
      }
      return out;
    }

    /** Build the xterm theme: plugin background + the selected text palette. */
    function termThemeFor(prefs) {
      var dark = pageIsDark(prefs);
      var base = dark ? TERM_BASE.dark : TERM_BASE.light;
      var preset = TERM_TEXT_MAP[prefs && prefs.termTextTheme] || TERM_TEXT_MAP.auto;
      var slots = preset.ansi || base.ansi;
      var theme = { background: base.background, foreground: base.foreground };
      for (var i = 0; i < TERM_SLOT_KEYS.length; i += 1) {
        theme[TERM_SLOT_KEYS[i]] = termInkFor(slots[i], dark);
      }
      theme.cursor = termAccent(prefs);
      theme.selectionBackground = termRgba(theme.cursor, 0.24);
      if (preset.id === "auto") {
        theme.blue = theme.cursor;
        theme.brightBlue = theme.cursor;
      }
      return theme;
    }

    /** Line-height mode -> xterm lineHeight. */
    function termLineHeightValue(mode) {
      if (mode === "compact") return 1.2;
      if (mode === "loose") return 1.8;
      return 1.5;
    }

    /** Terminal font size, clamped to the values the settings offer. */
    function termFontSize(value) {
      var size = Number(value);
      if (!isFinite(size)) return TERM_FONT_SIZE;
      return Math.max(11, Math.min(15, Math.round(size)));
    }

    /** Cursor preference -> xterm cursorStyle. */
    function termCursorStyle(mode) {
      if (mode === "bar") return "bar";
      if (mode === "underline") return "underline";
      return "block";
    }

    /** True when the page is in a dark theme. */
    function termIsDark() {
      var attr = document.documentElement.getAttribute("data-ds-theme-source") || "";
      if (attr === "dark") return true;
      if (attr === "light") return false;
      var root = document.querySelector(".dfx-root");
      if (root) {
        if (root.classList.contains("dfx-theme-dark")) return true;
        if (root.classList.contains("dfx-theme-light")) return false;
      }
      return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    }

    /** The xterm theme for the page theme. */
    function termTheme() {
      return termIsDark() ? TERM_THEMES.dark : TERM_THEMES.light;
    }

    /** hsv -> #rrggbb */
    function hsvToHex(h, sat, val) {
      var c = val * sat;
      var hp = (h % 360) / 60;
      var x = c * (1 - Math.abs((hp % 2) - 1));
      var r = 0, g = 0, b = 0;
      if (hp < 1) { r = c; g = x; } else if (hp < 2) { r = x; g = c; }
      else if (hp < 3) { g = c; b = x; } else if (hp < 4) { g = x; b = c; }
      else if (hp < 5) { r = x; b = c; } else { r = c; b = x; }
      var m = val - c;
      var to = function (n) { var v = Math.round((n + m) * 255); return ("0" + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); };
      return "#" + to(r) + to(g) + to(b);
    }

    /** #rrggbb -> {h,s,v} */
    function hexToHsv(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
      if (!m) return null;
      var n = parseInt(m[1], 16);
      var r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      var h = 0;
      if (d !== 0) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      if (h < 0) h += 360;
      return { h: Math.round(h), s: max === 0 ? 0 : d / max, v: max };
    }

    /** Character width for the terminal font, measured with a canvas. */
    function termCharWidth() {
      var canvas = document.createElement("canvas");
      var context = canvas.getContext("2d");
      context.font = TERM_FONT_SIZE + "px ui-monospace, SFMono-Regular, Menlo, monospace";
      return context.measureText("MMMMMMMMMM").width / 10;
    }

    /**
     * The cell size xterm actually renders with. Its internal cell height is
     * taller than fontSize * lineHeight, so it is read from the renderer and
     * only estimated when that is unavailable.
     * @param {object} terminal - xterm instance
     * @returns {object} width and height in css pixels
     */
    function termCell(terminal) {
      try {
        var dims = terminal && terminal._core && terminal._core._renderService && terminal._core._renderService.dimensions;
        var cell = dims && dims.css && dims.css.cell;
        if (cell && cell.width > 0 && cell.height > 0) return { width: cell.width, height: cell.height };
      } catch (error) {}
      return { width: termCharWidth(), height: TERM_FONT_SIZE * TERM_LINE_HEIGHT * 1.15 };
    }

    /** How many cells fit in the dock; the vertical padding is derived after. */
    function termGrid(host, terminal) {
      // A hidden DSH view reports clientWidth/clientHeight 0. Turning that
      // into min cols/rows resizes the terminal (and PTY) to 20x4, which
      // reflows the shell prompt; ignore it and wait for the visible refit.
      if (!host || host.clientWidth <= 0 || host.clientHeight <= 0) return null;
      var cell = termCell(terminal);
      var style = window.getComputedStyle(host);
      var padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      return {
        cols: Math.max(20, Math.floor((host.clientWidth - padX - 2) / cell.width)),
        // Vertical padding is owned by termCenter(); counting it here feeds the
        // centering offset back into the grid and shrinks the terminal on every
        // refit (theme switch, resize, tab switch).
        rows: Math.max(4, Math.floor((host.clientHeight - 2) / cell.height)),
      };
    }

    /** Split the leftover height evenly above and below the grid. */
    function termCenter(host, terminal) {
      var cell = termCell(terminal);
      var style = window.getComputedStyle(host);
      var base = parseFloat(style.getPropertyValue("--dfx-term-pad-y")) || 0;
      var used = terminal.rows * cell.height;
      var pad = Math.max(base, (host.clientHeight - used) / 2);
      host.style.paddingTop = pad + "px";
      host.style.paddingBottom = pad + "px";
    }

    /**
     * The docked terminal: a tab per shell, one xterm instance for the active
     * tab, polled output.
     * @param {object} props - cwd, height, handlers
     * @returns {object} element
     */
    function TerminalDock(props) {
      var hostRef = useRef(null);
      var termRef = useRef(null);
      var tabScrollRef = useRef(null);
      var [loadFailed, setLoadFailed] = useState(false);
      var [retryTick, setRetryTick] = useState(0);
      var [revision, setRevision] = useState(function () {
        if (termTabs.length === 0) termEnsureTab(props.cwd);
        else if (!termActiveKey) termActiveKey = termTabs[0].key;
        return 0;
      });
      var [editingKey, setEditingKey] = useState(null);
      var stateHistory = useState({ open: false, anchor: null, items: [], loading: false, query: "", active: 0 });
      var historyState = stateHistory[0];
      var setHistoryState = stateHistory[1];
      var [draftName, setDraftName] = useState("");
      var height = props.height;
      var [full, setFull] = useState(false);
      var active = null;
      for (var i = 0; i < termTabs.length; i += 1) {
        if (termTabs[i].key === termActiveKey) active = termTabs[i];
      }
      var bump = function () { setRevision(function (count) { return count + 1; }); };

      /** Rename a tab; an empty name falls back to the folder. */
      var commitTabName = function (tab) {
        var next = draftName.trim();
        tab.name = next.length > 0 ? next : null;
        setEditingKey(null);
        bump();
      };

      // the xterm instance is created once and reused for every tab, so
      // switching tabs never tears the terminal down and flashes the panel
      useEffect(function () {
        var disposed = false;
        var focusTimer = null;
        var hadTerminal = !!termRuntime.terminal;
        setLoadFailed(false);

        /** Build the instance once, then only move its wrapper between hosts. */
        var attach = function () {
          loadXterm().then(function (Terminal) {
            if (disposed) return;
            var host = hostRef.current;
            if (!host) return;
            if (!termRuntime.terminal) {
              var wrapper = document.createElement("div");
              wrapper.className = "dfx-term-view";
              var initialPrefs = readPrefs();
              var terminal = new Terminal({
                fontSize: termFontSize(initialPrefs.terminalFont),
                lineHeight: termLineHeightValue(initialPrefs.termLineHeight),
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                cursorBlink: true,
                cursorStyle: termCursorStyle(initialPrefs.termCursor),
                scrollback: 4000,
                allowProposedApi: true,
                allowTransparency: true,
                theme: termThemeFor(initialPrefs),
              });
              terminal.open(wrapper);
              try {
                if (window.CanvasAddon && window.CanvasAddon.CanvasAddon) {
                  terminal.loadAddon(new window.CanvasAddon.CanvasAddon());
                }
              } catch (error) { /* fall back to the DOM renderer */ }
              terminal.onSelectionChange(function () {
                if (!termRuntime.copyOnSelect) return;
                var picked = terminal.getSelection();
                if (picked && navigator.clipboard) navigator.clipboard.writeText(picked).catch(function () {});
              });
              termRuntime.terminal = terminal;
              termRuntime.wrapper = wrapper;
              termRuntime.boundKey = null;
            }
            if (termRuntime.wrapper && termRuntime.wrapper.parentNode !== host) {
              host.appendChild(termRuntime.wrapper);
            }
            termRef.current = termRuntime.terminal;
            try { if (typeof termRuntime.terminal.clearSelection === "function") termRuntime.terminal.clearSelection(); } catch (error) {}
            var grid = termGrid(host, termRuntime.terminal);
            if (grid) {
              if (termRuntime.terminal.cols !== grid.cols || termRuntime.terminal.rows !== grid.rows) {
                termRuntime.terminal.resize(grid.cols, grid.rows);
              }
              termCenter(host, termRuntime.terminal);
            }
            setRevision(function (count) { return count + 1; });
            if (hadTerminal && document.activeElement === document.body) {
              focusTimer = setTimeout(function () {
                focusTimer = null;
                if (disposed || document.activeElement !== document.body) return;
                var current = termRef.current;
                if (current && typeof current.focus === "function") {
                  try { current.focus(); } catch (error) {}
                }
              }, 80);
            }
          }).catch(function () { if (!disposed) setLoadFailed(true); });
        };

        // The very first build waits for an idle slot so the list paints first.
        var idle = null;
        if (termRuntime.terminal) {
          attach();
        } else if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
          idle = window.requestIdleCallback(attach, { timeout: 200 });
        } else {
          idle = setTimeout(attach, 0);
        }

        return function () {
          disposed = true;
          if (focusTimer) { clearTimeout(focusTimer); focusTimer = null; }
          if (idle !== null) {
            if (typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
              try { window.cancelIdleCallback(idle); } catch (error) { /* already fired */ }
            }
            clearTimeout(idle);
          }
          // Detach, never dispose: the next panel mount reattaches this instance.
          if (termRuntime.wrapper && termRuntime.wrapper.parentNode) {
            termRuntime.wrapper.parentNode.removeChild(termRuntime.wrapper);
          }
          termRef.current = null;
        };
      }, [retryTick]);

      // bind the reused terminal to the active tab: replay its screen, then
      // forward keys and poll its output
      useEffect(function () {
        var terminal = termRef.current;
        var host = hostRef.current;
        if (!terminal || !host || !active) return undefined;
        var stopped = false;
        var timer = null;
        var inputTimer = null;
        var pending = "";
        var dataSub = null;
        var abortPoll = typeof AbortController === "function" ? new AbortController() : null;

        if (termRuntime.boundKey !== active.key) {
          termRuntime.boundKey = active.key;
          try { if (typeof terminal.clearSelection === "function") terminal.clearSelection(); } catch (error) {}
          terminal.reset();
          var replay = termReplayTail(active.log);
          if (replay) terminal.write(replay);
        } else if (active.pendingTail) {
          // A poll payload that was cut short by a panel switch: rebuild from
          // the authoritative tab log instead of replaying bytes we already
          // wrote (which duplicated the last prompt on return).
          terminal.reset();
          terminal.write(termReplayTail(active.log));
          active.pendingTail = null;
        }

        var flush = function () {
          if (!pending || !active.id) return;
          var data = pending;
          pending = "";
          fetch(API + "/term", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "input", id: active.id, data: data }),
          }).catch(function () {});
        };
        dataSub = terminal.onData(function (data) {
          if (!active.id) return;
          pending += data;
          if (inputTimer) return;
          inputTimer = setTimeout(function () { inputTimer = null; flush(); }, 12);
        });

        var tick = function () {
          if (stopped) return;
          fetch(API + "/term-poll?id=" + encodeURIComponent(active.id) + "&since=" + active.since + "&wait=1&timeout=15000", abortPoll ? { signal: abortPoll.signal } : undefined)
            .then(function (response) { return response.json(); })
            .then(function (payload) {
              if (stopped) return;
              if (payload.gone) {
                active.id = null;
                active.since = 0;
                active.log = "";
                active.pendingTail = null;
                active.exited = false;
                try { terminal.reset(); if (typeof terminal.clearSelection === "function") terminal.clearSelection(); } catch (error) {}
                bump();
                return;
              }
              if (payload.data) {
                var data = payload.data;
                active.since = payload.since;
                active.log = (active.log + data).slice(-TERM_LOG_LIMIT);
                active.pendingTail = data;
                termFeed(terminal, data, function () { return stopped; }, function () {
                  if (stopped) return;
                  active.pendingTail = null;
                  if (payload.exited) { active.exited = true; return; }
                  timer = setTimeout(tick, 0);
                });
                return;
              }
              if (payload.exited) { active.exited = true; return; }
              timer = setTimeout(tick, 30);
            })
            .catch(function () { if (!stopped) timer = setTimeout(tick, 800); });
        };

        if (active.id) {
          // Resuming after a panel switch: give the first paint a moment, then
          // drain whatever the pty buffered while the panel was hidden.
          timer = setTimeout(tick, 200);
        } else {
          var grid = termGrid(host, terminal) || { cols: terminal.cols, rows: terminal.rows };
          fetch(API + "/term", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "open", cwd: active.cwd, cols: grid.cols, rows: grid.rows }),
          }).then(function (response) { return response.json(); }).then(function (payload) {
            if (stopped) {
              if (payload && payload.id) fetch(API + "/term", { method: "POST", body: JSON.stringify({ action: "close", id: payload.id }) }).catch(function () {});
              return;
            }
            if (!payload || !payload.id) return;
            active.id = payload.id;
            active.pty = !!payload.pty;
            active.since = 0;
            active.log = "";
            active.exited = false;
            tick();
          });
        }

        return function () {
          stopped = true;
          // Abandon the 15s long-poll so many tab switches do not pile up
          // six browser connections and block the next input POST.
          if (abortPoll) { try { abortPoll.abort(); } catch (error) {} }
          if (timer) { clearTimeout(timer); timer = null; }
          if (inputTimer) { clearTimeout(inputTimer); inputTimer = null; }
          if (dataSub) dataSub.dispose();
        };
      }, [revision]);

      // a folder opened from the panel gets its own tab
      useEffect(function () {
        if (!props.cwd) return;
        var current = null;
        for (var i = 0; i < termTabs.length; i += 1) {
          if (termTabs[i].key === termActiveKey) current = termTabs[i];
        }
        if (current && current.cwd === props.cwd) return;
        var before = termActiveKey;
        termEnsureTab(props.cwd);
        if (before !== termActiveKey) bump();
      }, [props.cwd]);

      // refit the active tab when the dock is dragged, and tell the shell
      useEffect(function () {
        var terminal = termRef.current;
        var host = hostRef.current;
        if (!terminal || !host || !active) return;
        var grid = termGrid(host, terminal);
        if (!grid) return;
        terminal.resize(grid.cols, grid.rows);
        termCenter(host, terminal);
        if (active.id) {
          fetch(API + "/term", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "resize", id: active.id, cols: grid.cols, rows: grid.rows }),
          }).catch(function () {});
        }
      }, [height, props.full]);

      /* Refit whenever the dock itself changes size (window resize, sidebar
       * toggle, fullscreen), and keep the pty in sync so column-aware tools
       * such as ls do not print for the old width. */
      useEffect(function () {
        var terminal = termRef.current;
        var host = hostRef.current;
        if (!terminal || !host || !active) return undefined;
        var timer = null;
        var refit = function () {
          timer = null;
          var grid = termGrid(host, terminal);
          if (!grid) {
            try { if (typeof terminal.clearSelection === "function") terminal.clearSelection(); } catch (error) {}
            return;
          }
          if (terminal.cols === grid.cols && terminal.rows === grid.rows) return;
          terminal.resize(grid.cols, grid.rows);
          termCenter(host, terminal);
          if (active.id) {
            fetch(API + "/term", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "resize", id: active.id, cols: grid.cols, rows: grid.rows }),
            }).catch(function () {});
          }
        };
        var schedule = function () {
          if (timer) return;
          timer = setTimeout(refit, 120);
        };
        var observer = null;
        if (typeof ResizeObserver === "function") {
          observer = new ResizeObserver(schedule);
          try { observer.observe(host, { box: "border-box" }); } catch { observer.observe(host); }
        }
        window.addEventListener("resize", schedule);
        schedule();
        return function () {
          window.removeEventListener("resize", schedule);
          if (observer) observer.disconnect();
          if (timer) { clearTimeout(timer); timer = null; }
        };
      }, [revision, props.full]);

      var termPrefs = readPrefs();
      var pageDark = pageIsDark(termPrefs);
      termRuntime.copyOnSelect = termPrefs.termCopyOnSelect === true;
      var termSig = [
        termPrefs.terminalFont, termPrefs.termLineHeight, termPrefs.termTextTheme, termPrefs.accent,
        termPrefs.termCursor, props.glass ? "1" : "0",
        pageDark ? "dark" : "light",
      ].join("|");

      /* Live-apply the terminal preferences without rebuilding the instance. */
      useEffect(function () {
        var terminal = termRef.current;
        if (!terminal) return;
        try {
        var current = readPrefs();
        termRuntime.copyOnSelect = current.termCopyOnSelect === true;
        terminal.options.fontSize = termFontSize(current.terminalFont);
        terminal.options.lineHeight = termLineHeightValue(current.termLineHeight);
        terminal.options.cursorStyle = termCursorStyle(current.termCursor);
        var seeThrough = !!props.glass;
        var theme = termThemeFor(current);
        terminal.options.theme = seeThrough ? Object.assign({}, theme, { background: "rgba(0, 0, 0, 0)" }) : theme;
        try { terminal.refresh(0, Math.max(0, terminal.rows - 1)); } catch (error) { /* renderer is not ready */ }
        var host = hostRef.current;
        if (host) {
          var grid = termGrid(host, terminal);
          if (!grid) return;
          terminal.resize(grid.cols, grid.rows);
          termCenter(host, terminal);
          // Keep the pty in sync with the new font metrics, otherwise ls and
          // other column-aware tools keep printing for the old width.
          if (active && active.id) {
            fetch(API + "/term", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ action: "resize", id: active.id, cols: grid.cols, rows: grid.rows }),
            }).catch(function () {});
          }
        }
        } catch (error) {
          // Keep the panel alive if an option is rejected by xterm.
          if (typeof console !== "undefined" && console.warn) console.warn("terminal options:", error);
        }
      }, [termSig]);

      var closeHistory = function () {
        setHistoryState(function (current) { return Object.assign({}, current, { open: false, anchor: null }); });
      };
      var toggleHistory = function (event) {
        if (historyState.open) { closeHistory(); return; }
        var rect = event.currentTarget.getBoundingClientRect();
        setHistoryState({ open: true, anchor: { top: rect.top, bottom: rect.bottom, right: rect.right }, items: [], loading: true, query: "", active: 0 });
        fetch(API + "/term-history?limit=50")
          .then(function (response) { return response.json(); })
          .then(function (payload) {
            setHistoryState(function (current) {
              return Object.assign({}, current, { items: (payload && payload.items) || [], loading: false });
            });
          })
          .catch(function () {
            setHistoryState(function (current) { return Object.assign({}, current, { loading: false }); });
          });
      };
      var pickHistory = function (command) {
        var terminal = termRef.current;
        if (terminal && typeof terminal.paste === "function") {
          terminal.paste(command);
          terminal.focus();
        } else if (active && active.id) {
          fetch(API + "/term", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: "input", id: active.id, data: command }),
          }).catch(function () {});
        }
        closeHistory();
      };
      var histAll = historyState.items || [];
      var histQuery = String(historyState.query || "").trim().toLowerCase();
      var histFiltered = histQuery
        ? histAll.filter(function (command) { return command.toLowerCase().indexOf(histQuery) !== -1; })
        : histAll;
      var histActive = Math.min(historyState.active || 0, Math.max(0, histFiltered.length - 1));
      var histFreq = {};
      histAll.forEach(function (command) { histFreq[command] = (histFreq[command] || 0) + 1; });
      var histFrequent = {};
      Object.keys(histFreq)
        .filter(function (command) { return histFreq[command] >= 2; })
        .sort(function (left, right) { return histFreq[right] - histFreq[left]; })
        .slice(0, 3)
        .forEach(function (command) { histFrequent[command] = true; });
      var histBadgeAt = {};
      Object.keys(histFrequent).forEach(function (command) { histBadgeAt[histAll.indexOf(command)] = true; });
      var moveHist = function (delta) {
        setHistoryState(function (current) {
          var list = current.items || [];
          var query = String(current.query || "").trim().toLowerCase();
          if (query) list = list.filter(function (command) { return command.toLowerCase().indexOf(query) !== -1; });
          var next = Math.max(0, Math.min(list.length - 1, (current.active || 0) + delta));
          return Object.assign({}, current, { active: next });
        });
      };
      useEffect(function () {
        if (!historyState.open) return undefined;
        var list = document.querySelector(".dfx-term-hist .list");
        if (!list) return undefined;
        var item = list.querySelectorAll(".item")[historyState.active || 0];
        if (item && item.scrollIntoView) item.scrollIntoView({ block: "nearest" });
        return undefined;
      }, [historyState.active, historyState.open, historyState.query]);

      /* The terminal keeps its selection after the surrounding view is hidden.
       * Drop it when focus/visibility leaves so a black selected prompt glyph
       * is not left behind when the user comes back. */
      useEffect(function () {
        var clearSelected = function () {
          var terminal = termRef.current;
          if (!terminal || typeof terminal.clearSelection !== "function") return;
          try { terminal.clearSelection(); } catch (error) {}
        };
        var onVisibility = function () { if (document.visibilityState === "hidden") clearSelected(); };
        window.addEventListener("blur", clearSelected);
        document.addEventListener("visibilitychange", onVisibility);
        return function () {
          window.removeEventListener("blur", clearSelected);
          document.removeEventListener("visibilitychange", onVisibility);
        };
      }, []);

      /**
       * Keep the active terminal tab in view in the scroll strip and fade the
       * edges that have hidden tabs. Runs after tab switches / new / close and
       * on width changes; the right-side action buttons never scroll.
       */
      useLayoutEffect(function () {
        var scroller = tabScrollRef.current;
        if (!scroller) return undefined;
        var bar = scroller.parentElement;
        var updateOverflow = function () {
          var overflow = scroller.scrollWidth - scroller.clientWidth > 1;
          if (bar) bar.classList.toggle("dfx-term-tabs--overflow", overflow);
          var maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
          var left = scroller.scrollLeft > 1 ? 24 : 0;
          var right = maxScroll - scroller.scrollLeft > 1 ? 24 : 0;
          var mask = left || right
            ? "linear-gradient(to right, transparent 0px, #000 " + left + "px, #000 calc(100% - " + right + "px), transparent 100%)"
            : "none";
          scroller.style.webkitMaskImage = mask;
          scroller.style.maskImage = mask;
          if (bar) {
            var prev = bar.querySelector(".dfx-term-tabnav--prev");
            var next = bar.querySelector(".dfx-term-tabnav--next");
            if (prev) prev.disabled = !overflow || scroller.scrollLeft <= 1;
            if (next) next.disabled = !overflow || scroller.scrollLeft >= maxScroll - 1;
          }
        };
        var revealActive = function () {
          var node = scroller.querySelector(".dfx-term-tab--active");
          if (!node) return;
          var sr = scroller.getBoundingClientRect();
          var nr = node.getBoundingClientRect();
          var gap = 4;
          if (nr.left < sr.left + gap) scroller.scrollLeft -= (sr.left + gap - nr.left);
          else if (nr.right > sr.right - gap) scroller.scrollLeft += (nr.right - sr.right + gap);
        };
        var onWheel = function (event) {
          if (scroller.scrollWidth - scroller.clientWidth <= 1) return;
          if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !event.deltaY) return;
          event.preventDefault();
          scroller.scrollLeft = Math.max(0, Math.min(scroller.scrollWidth - scroller.clientWidth, scroller.scrollLeft + event.deltaY));
        };
        var onResize = function () { revealActive(); updateOverflow(); };
        revealActive();
        updateOverflow();
        revealActive();
        updateOverflow();
        scroller.addEventListener("scroll", updateOverflow, { passive: true });
        scroller.addEventListener("wheel", onWheel, { passive: false });
        var observer = typeof ResizeObserver === "function" ? new ResizeObserver(updateOverflow) : null;
        if (observer) observer.observe(scroller);
        window.addEventListener("resize", onResize);
        return function () {
          scroller.removeEventListener("scroll", updateOverflow);
          scroller.removeEventListener("wheel", onWheel);
          window.removeEventListener("resize", onResize);
          if (observer) observer.disconnect();
        };
      }, [termActiveKey, termTabs.length, termPrefs.termTabs, revision]);

      var scrollTermTabsBy = function (direction) {
        var scroller = tabScrollRef.current;
        if (!scroller) return;
        var step = Math.max(96, Math.floor(scroller.clientWidth * 0.72));
        if (typeof scroller.scrollBy === "function") scroller.scrollBy({ left: direction * step, behavior: "smooth" });
        else scroller.scrollLeft += direction * step;
      };

      var onHistKey = function (event) {
        if (event.key === "ArrowDown") { event.preventDefault(); moveHist(1); }
        else if (event.key === "ArrowUp") { event.preventDefault(); moveHist(-1); }
        else if (event.key === "Enter") {
          event.preventDefault();
          var command = histFiltered[histActive];
          if (command) pickHistory(command);
        } else if (event.key === "Escape") { event.preventDefault(); closeHistory(); }
      };

      var historyNode = null;
      if (historyState.open && historyState.anchor) {
        var histW = 340;
        var histH = 360;
        var histTop = historyState.anchor.bottom + 8;
        if (histTop + histH > (window.innerHeight || 900) - 12) {
          histTop = Math.max(12, historyState.anchor.top - histH - 8);
        }
        var histLeft = Math.max(8, Math.min(historyState.anchor.right - histW, (window.innerWidth || 1200) - histW - 8));
        historyNode = portalToBody(h("div", { key: "term-history-portal" }, [
          h("div", { key: "bd", className: "dfx-term-hist-backdrop", onPointerDown: closeHistory }),
          h("div", {
            key: "pop", className: "dfx-term-hist" + (props.glass ? " dfx-term-hist--glass" : "") + (pageDark ? " dfx-theme-dark" : " dfx-theme-light"),
            style: { position: "fixed", top: histTop + "px", left: histLeft + "px", width: histW + "px", maxHeight: histH + "px", "--dfx-brand": termAccent(termPrefs) },
            onPointerDown: function (event) { event.stopPropagation(); },
          },
            h("div", { className: "hd" },
              glyph("history", 13),
              h("span", null, t("历史命令")),
              h("span", { className: "n" }, tf("{n} 条", { n: String(histAll.length) }))),
            h("div", { className: "search" },
              glyph("search", 13),
              h("input", {
                autoFocus: true,
                value: historyState.query || "",
                placeholder: t("搜索历史命令…"),
                spellCheck: false,
                "aria-label": t("搜索历史命令…"),
                onChange: function (event) {
                  var value = event.target.value;
                  setHistoryState(function (current) { return Object.assign({}, current, { query: value, active: 0 }); });
                },
                onKeyDown: onHistKey,
              })),
            h("div", { className: "list" },
              historyState.loading
                ? h("div", { className: "empty" }, t("加载中…"))
                : histFiltered.length
                  ? histFiltered.map(function (command, index) {
                    var originalIndex = histAll.indexOf(command);
                    return h("button", {
                      key: "cmd" + index, type: "button",
                      className: "item" + (index === histActive ? " sel" : ""),
                      title: command,
                      onMouseEnter: function () {
                        setHistoryState(function (current) { return Object.assign({}, current, { active: index }); });
                      },
                      onClick: function () { pickHistory(command); },
                    },
                      h("span", { className: "ix" }, String(index + 1).padStart(2, "0")),
                      h("span", { className: "cmd" }, command),
                      index === 0 && !histQuery ? h("span", { className: "badge" }, t("最近")) : null,
                      !histQuery && index !== 0 && histBadgeAt[index] ? h("span", { className: "badge" }, t("常用")) : null,
                      h("span", { className: "go" }, "↵"));
                  })
                  : h("div", { className: "empty" }, histQuery ? t("没有匹配的命令") : t("暂无历史命令"))),
            h("div", { className: "foot" },
              h("span", { className: "k" }, "↑"), h("span", { className: "k" }, "↓"), h("span", null, t("选择")),
              h("span", { className: "k" }, "↵"), h("span", null, t("填入")),
              h("span", { className: "k" }, "esc"), h("span", null, t("关闭"))))
        ]));
      }

      var termTabLabels = [];
      var termTabPrevBase = null;
      var termTabRun = 0;
      termTabs.forEach(function (tab) {
        var base = tab.name || termTabName(tab.cwd);
        if (base === termTabPrevBase) termTabRun += 1;
        else { termTabPrevBase = base; termTabRun = 1; }
        termTabLabels.push(termTabRun > 1 ? base + " " + termTabRun : base);
      });

      var scheme = termThemeFor(termPrefs);
      var seeThrough = !!props.glass;
      var palette = seeThrough ? Object.assign({}, scheme, { background: "transparent" }) : scheme;
      var termClass = "dfx-term"
        + (props.full ? " dfx-term--full" : "")
        + (props.glass ? " dfx-term--glass" : "")
        + (seeThrough ? " dfx-term--transparent" : "");
      return h("div", {
        className: termClass,
        style: { height: props.full ? "100%" : height + "px", background: seeThrough ? null : palette.background, color: palette.foreground },
      },
        props.full ? null : h("div", { className: "dfx-term-grip", onPointerDown: props.onGrip, title: t("拖动调整高度") }),
        h("div", { className: "dfx-term-tabs" + (termPrefs.termTabs === false ? " dfx-term-tabs--off" : "") },
          termPrefs.termTabs === false ? null : h("button", {
            type: "button",
            className: "dfx-term-tabnav dfx-term-tabnav--prev",
            title: t("向左滚动标签"),
            "aria-label": t("向左滚动标签"),
            onClick: function () { scrollTermTabsBy(-1); },
          }, glyph("chevronDown", 12)),
          termPrefs.termTabs === false ? null : h("div", { className: "dfx-term-tabscroll", ref: tabScrollRef },
            termTabs.map(function (tab, tabIndex) {
            return h("div", {
              key: tab.key,
              className: "dfx-term-tab" + (tab.key === termActiveKey ? " dfx-term-tab--active" : ""),
              title: tab.cwd,

              onClick: function () {
                if (termActiveKey !== tab.key) {
                  termActiveKey = tab.key;
                  bump();
                  setTimeout(function () {
                    var terminal = termRef.current;
                    if (terminal && typeof terminal.focus === "function") {
                      try { terminal.focus(); } catch (error) {}
                    }
                  }, 0);
                }
              },
            },
              glyph("terminal", 13),
              tab.key === editingKey
                ? h("input", {
                  className: "dfx-term-tabinput",
                  value: draftName,
                  autoFocus: true,
                  spellCheck: false,
                  onClick: function (event) { event.stopPropagation(); },
                  onChange: function (event) { setDraftName(event.target.value); },
                  onBlur: function () { commitTabName(tab); },
                  onKeyDown: function (event) {
                    if (event.key === "Enter") { event.preventDefault(); commitTabName(tab); }
                    else if (event.key === "Escape") { event.preventDefault(); setEditingKey(null); }
                  },
                })
                : h("span", {
                  className: "dfx-term-tabname",
                  title: t("双击重命名"),
                  onDoubleClick: function (event) {
                    event.stopPropagation();
                    setDraftName(tab.name || termTabName(tab.cwd));
                    setEditingKey(tab.key);
                  },
                }, termTabLabels[tabIndex]),
              h("button", {
                type: "button",
                className: "dfx-term-tabclose",
                title: t("关闭终端"),
                "aria-label": t("关闭终端"),
                onClick: function (event) {
                  event.stopPropagation();
                  termCloseTab(tab);
                  if (termTabs.length === 0) { termDisposeRuntime(); props.onClose(); return; }
                  bump();
                },
              }, glyph("close", 12)));
          })),
          termPrefs.termTabs === false ? null : h("button", {
            type: "button",
            className: "dfx-term-tabnav dfx-term-tabnav--next",
            title: t("向右滚动标签"),
            "aria-label": t("向右滚动标签"),
            onClick: function () { scrollTermTabsBy(1); },
          }, glyph("chevronDown", 12)),
          h("div", { className: "dfx-term-actions" },
            termPrefs.termTabs === false ? null : h("button", {
            type: "button",
            className: "dfx-term-new",
            title: t("新建终端"),
            "aria-label": t("新建终端"),
            onClick: function () { termNewTab(active ? active.cwd : props.cwd); bump(); },
          }, glyph("plus", 14)),
          h("button", {
            type: "button",
            className: "dfx-term-hide",
            title: t("历史命令"),
            "aria-label": t("历史命令"),
            onClick: toggleHistory,
          }, glyph("history", 15)),
          h("button", {
            type: "button",
            className: "dfx-term-hide",
            title: t("清屏"),
            "aria-label": t("清屏"),
            onClick: function () {
              var terminal = termRef.current;
              if (active && active.id) {
                fetch(API + "/term", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ action: "input", id: active.id, data: "" }),
                }).catch(function () {});
              } else if (terminal && typeof terminal.clear === "function") {
                terminal.clear();
              }
              if (terminal && typeof terminal.focus === "function") terminal.focus();
            },
          }, glyph("clear", 15)),
          h("button", {
            type: "button",
            className: "dfx-term-hide",
            title: t("终端设置"),
            "aria-label": t("终端设置"),
            onClick: props.onOpenSettings,
          }, glyph("sliders", 15)),
          h("button", {
            type: "button",
            className: "dfx-term-hide",
            title: props.full ? t("退出全屏") : t("终端全屏"),
            "aria-label": props.full ? t("退出全屏") : t("终端全屏"),
            "aria-pressed": props.full ? "true" : "false",
            onClick: props.onToggleFull,
          }, glyph(props.full ? "minimize" : "maximize", 15)),
          h("button", {
            type: "button",
            className: "dfx-term-hide",
            title: t("隐藏终端"),
            "aria-label": t("隐藏终端"),
            onClick: props.onClose,
          }, glyph("chevronDown", 15)))),
        historyNode,
        h("div", { className: "dfx-term-body", ref: hostRef },
          loadFailed
            ? h("div", { className: "dfx-term-fail" },
              glyph("terminal", 18),
              h("span", null, t("终端渲染器加载失败")),
              h("span", { className: "dfx-term-fail-hint" }, t("插件里的 @xterm/xterm 没有找到，重装插件或刷新后重试")),
              h("button", {
                type: "button",
                className: "dfx-btn",
                onClick: function () { setLoadFailed(false); setRetryTick(function (count) { return count + 1; }); },
              }, t("重试")))
            : null));
    }

    /** Identity shared by the sidebar entry and the main panel it opens. */
    var PANEL_ID = "dsh-file-explorer";
    /** Host route prefix served by lib/index.js. */
    var API = "/api/file-explorer";
    /** Do not leave a directory forever in the loading state. */
    var LIST_TIMEOUT_MS = 15000;

    /** Whether this UI runs inside the desktop shell or an ordinary browser. */
    var CLIENT_SURFACE = (function () {
      try {
        if (typeof navigator !== "undefined" && /Electron/i.test(String(navigator.userAgent || ""))) return "desktop";
        if (typeof window !== "undefined" && (window.__DSH_DESKTOP__ || window.dshDesktop || window.electronAPI)) return "desktop";
      } catch (error) { /* browser without these globals */ }
      return "web";
    })();
    var STYLE_ID = "dsh-file-explorer-style";

    /** Root context of the running client plugin, used only for optional DSH 0.3 services. */
    var pluginCtx = null;

    /** Read a client service without declaring a hard inject dependency. */
    function optionalService(name) {
      if (!pluginCtx) return null;
      try {
        if (pluginCtx.reflect && typeof pluginCtx.reflect.get === "function") {
          var viaReflect = pluginCtx.reflect.get(name);
          if (viaReflect) return viaReflect;
        }
      } catch (error) { /* service is not available in this DSH version */ }
      try {
        if (typeof pluginCtx.get === "function") {
          var viaContext = pluginCtx.get(name);
          if (viaContext) return viaContext;
        }
      } catch (error) { /* optional lookup only */ }
      return null;
    }

    /** Browser/device profile, with the old UA path as the fallback. */
    var DEVICE_PROFILE = null;
    function readDeviceProfile() {
      var info = null;
      try {
        var service = optionalService("deviceInfo");
        if (service && typeof service.getClientInfo === "function") info = service.getClientInfo();
      } catch (error) { info = null; }
      var formFactor = info && info.formFactor ? info.formFactor : "";
      if (!formFactor) {
        try {
          var ua = String((navigator && navigator.userAgent) || "").toLowerCase();
          formFactor = /ipad|tablet/.test(ua) ? "tablet" : /mobile|iphone|android/.test(ua) ? "mobile" : "desktop";
        } catch (error) { formFactor = "desktop"; }
      }
      return {
        surface: CLIENT_SURFACE,
        formFactor: formFactor,
        platform: (info && info.platform) || "",
        browser: (info && info.browserName) || "",
      };
    }

    /** Set by the panel so other DSH menus can navigate it. */
    var externalOpenRef = { current: null };
    var pendingExternalOpen = null;

    /** Read a projected string value from a Session list snapshot. */
    function projectedValue(values, key) {
      if (!values) return "";
      try {
        var value = values[key];
        return typeof value === "string" ? value : "";
      } catch (error) { return ""; }
    }

    /** Resolve a Session-relative target before opening it in the panel. */
    function externalTargetPath(targetPath, sessionId) {
      var path = String(targetPath || "");
      if (!path) return "";
      if (/^(?:[A-Za-z]:[\\/]|\/)/.test(path)) return path;
      var sessions = optionalService("sessions");
      if (!sessions || !sessions.list) return "";
      try {
        var state = sessions.list.getSnapshot();
        var row = state && state.byId ? state.byId[sessionId] : null;
        var cwd = "";
        // The live workingDirectory projection is authoritative; the list
        // header cwd is only the original project and can differ after a
        // workspace switch. Mirror DSH's selectSessionDirectory order.
        try {
          var binding = sessions.binding ? sessions.binding(sessionId) : null;
          var live = binding && binding.session && binding.session.projections
            ? binding.session.projections.faceOf("workingDirectory").getSnapshot()
            : null;
          if (typeof live === "string") cwd = live;
        } catch (error) { /* no live binding */ }
        if (!cwd) cwd = projectedValue(
          state && state.projectionsBySession && state.projectionsBySession[sessionId]
            ? state.projectionsBySession[sessionId].values : null,
          "workingDirectory");
        if (!cwd) cwd = projectedValue(row ? row.projectionValues : null, "workingDirectory");
        if (!cwd && row && row.cwd) cwd = String(row.cwd);
        if (!cwd) return "";
        var sep = cwd.indexOf("\\") !== -1 ? "\\" : "/";
        return cwd.replace(/[\\/]+$/, "") + sep + path.replace(/^[\\/]+/, "");
      } catch (error) { return ""; }
    }

    /** Open a file or folder from a DSH shared context menu. */
    function openInFileManager(targetPath, isDir, sessionId) {
      var absolute = externalTargetPath(targetPath, sessionId);
      if (!absolute) return;
      var openPath = isDir ? absolute : parentOf(absolute);
      var focus = isDir ? null : absolute;
      pendingExternalOpen = { path: openPath, focus: focus };
      var layout = layoutRef.current;
      if (layout && typeof layout.selectPanel === "function") {
        try { layout.selectPanel(PANEL_ID); } catch (error) { /* panel is not registered */ }
      }
      var attempts = 0;
      var openWhenReady = function () {
        if (externalOpenRef.current) {
          var opening = pendingExternalOpen;
          pendingExternalOpen = null;
          if (opening) externalOpenRef.current(opening.path, opening.focus);
          return;
        }
        attempts += 1;
        if (attempts < 40) setTimeout(openWhenReady, 50);
      };
      openWhenReady();
    }

    /** Insert native atomic references when DSH 0.3 exposes them. */
    function insertNativeReferences(entries) {
      if (!entries || entries.length === 0) return false;
      try {
        var conversation = optionalService("conversation");
        var sessions = optionalService("sessions");
        if (!conversation || !sessions || !conversation.input) return false;
        var state = sessions.list && sessions.list.getSnapshot ? sessions.list.getSnapshot() : null;
        if (!state || !state.ids) return false;
        var mainId = null;
        for (var index = 0; index < state.ids.length; index += 1) {
          var id = state.ids[index];
          var info = sessions.retainInfo(id).getSnapshot();
          if (info && info.retainedBy && info.retainedBy.mainView > 0) { mainId = id; break; }
        }
        if (!mainId) return false;
        var binding = sessions.binding(mainId);
        if (!binding) return false;
        var input = conversation.input.for(binding.ctx);
        if (!input || typeof input.addReferences !== "function" || typeof input.canInsertReferences !== "function" || !input.canInsertReferences()) return false;
        var references = entries.map(function (entry) {
          var path = String(entry.path || "");
          var mentionPath = entry.dir ? path.replace(/[\\/]+$/, "") + "/" : path;
          var mention = /\s/.test(mentionPath) ? '@"' + mentionPath.replace(/"/g, '\\"') + '"' : "@" + mentionPath;
          return {
            source: "reference",
            ref: mention,
            label: entry.name || basenameOf(path),
            appearance: entry.dir ? "folder" : "file",
            clipboardText: mention,
          };
        });
        if (!input.addReferences(references)) return false;
        if (typeof input.focus === "function") input.focus();
        return true;
      } catch (error) { return false; }
    }

    /** Register file-manager actions into DSH's shared context menus when available. */
    function registerSharedFileActions(ctx) {
      if (!ctx || !ctx.effect) return;
      var attempts = 0;
      var timer = null;
      var registered = false;
      var attempt = function () {
        if (registered) return;
        var menus = optionalService("contextMenus");
        if (menus && typeof menus.register === "function") {
          registered = true;
          try {
            ctx.effect(function () {
              var disposers = [];
              disposers.push(menus.register({
                id: "file-explorer.directory",
                target: "directory",
                order: 500,
                resolve: function (target) {
                  if (target.hostId) return [];
                  var path = externalTargetPath(target.path, target.sessionId);
                  if (!path) return [];
                  return [{
                    id: "open-in-file-explorer",
                    label: t("在文件管理器中打开"),
                    run: function () { openInFileManager(target.path, true, target.sessionId); },
                  }];
                },
              }));
              disposers.push(menus.register({
                id: "file-explorer.file",
                target: "file",
                order: 500,
                resolve: function (target) {
                  if (target.hostId) return [];
                  var path = externalTargetPath(target.path, target.sessionId);
                  if (!path) return [];
                  return [{
                    id: "reveal-in-file-explorer",
                    label: t("在文件管理器中显示"),
                    run: function () { openInFileManager(target.path, false, target.sessionId); },
                  }];
                },
              }));
              return function () {
                disposers.forEach(function (dispose) { try { dispose(); } catch (error) { /* already gone */ } });
              };
            }, "file-explorer: shared file actions");
          } catch (error) { /* registration is best effort */ }
          return;
        }
        attempts += 1;
        if (attempts < 20) timer = setTimeout(attempt, 250);
      };
      if (ctx.effect) {
        ctx.effect(function () {
          return function () { if (timer) clearTimeout(timer); };
        }, "file-explorer: optional service retry");
      }
      attempt();
    }

    /** Remembered navigation, clipboard and view so switching panels does not lose them. */
    var remembered = { path: null, listing: null, listingAt: 0, entryMeta: null, entryMetaPath: null, clipboard: null, view: null, termOpen: false, termCwd: null, termFull: false, selectionPath: null, selectionPaths: [], anchorPath: null };

    /**
     * Terminal tabs, kept outside the panel so switching to a conversation and
     * back reattaches the same shells instead of starting new ones.
     */
    var termTabs = [];
    var termActiveKey = null;
    var termTabSeq = 0;
    var TERM_LOG_LIMIT = 200 * 1024;
    /** How much of a tab log is replayed when the xterm has to be rebuilt. */
    var TERM_REPLAY_LIMIT = 20 * 1024;
    /** One write slice; keeps a big backlog from blocking the main thread. */
    var TERM_WRITE_CHUNK = 16 * 1024;

    /**
     * The live xterm, kept outside the React tree. The panel is unmounted on
     * every panel switch, so the instance is detached instead of disposed and
     * moved into the next host: no rebuild, no scrollback replay, no stall.
     */
    var termRuntime = { terminal: null, wrapper: null, boundKey: null };

    /** Drop the persisted instance (only when the last tab closes). */
    function termDisposeRuntime() {
      if (termRuntime.wrapper && termRuntime.wrapper.parentNode) {
        termRuntime.wrapper.parentNode.removeChild(termRuntime.wrapper);
      }
      if (termRuntime.terminal) {
        try { termRuntime.terminal.dispose(); } catch (error) { /* already gone */ }
      }
      termRuntime = { terminal: null, wrapper: null, boundKey: null };
    }

    /**
     * The tail of a tab log, used when the terminal is rebuilt from scratch.
     * @param {string} log - full tab log
     * @returns {string} replayable tail
     */
    function termReplayTail(log) {
      if (!log) return "";
      if (log.length <= TERM_REPLAY_LIMIT) return log;
      return "\u001b[2m… 更早的输出已省略 …\u001b[0m\r\n" + log.slice(-TERM_REPLAY_LIMIT);
    }

    /**
     * Write a poll payload in slices so a large backlog stays responsive.
     * @param {object} terminal - xterm instance
     * @param {string} data - bytes to write
     * @param {function} isStopped - abort check
     * @param {function} done - called after the last slice
     * @returns {void}
     */
    function termFeed(terminal, data, isStopped, done) {
      if (data.length <= TERM_WRITE_CHUNK) {
        terminal.write(data);
        done();
        return;
      }
      var index = 0;
      var step = function () {
        if (isStopped()) return;
        terminal.write(data.slice(index, index + TERM_WRITE_CHUNK));
        index += TERM_WRITE_CHUNK;
        if (index < data.length) setTimeout(step, 0);
        else done();
      };
      step();
    }

    /** The folder name a tab shows. */
    function termTabName(path) {
      var clean = String(path || "").replace(/[\\/]+$/, "");
      var parts = clean.split(/[\\/]/);
      return parts[parts.length - 1] || clean || "终端";
    }

    /** The tab for a folder, appended (and activated) when it is missing. */
    function termEnsureTab(cwd) {
      for (var i = 0; i < termTabs.length; i += 1) {
        if (termTabs[i].cwd === cwd) { termActiveKey = termTabs[i].key; return termTabs[i]; }
      }
      var tab = { key: "tt" + (termTabSeq += 1), id: null, cwd: cwd, name: null, since: 0, log: "", pty: false, exited: false };
      termTabs.push(tab);
      termActiveKey = tab.key;
      return tab;
    }

    /** Append a fresh tab in a folder, even when one is already open there. */
    function termNewTab(cwd) {
      var tab = { key: "tt" + (termTabSeq += 1), id: null, cwd: cwd, name: null, since: 0, log: "", pty: false, exited: false };
      termTabs.push(tab);
      termActiveKey = tab.key;
      return tab;
    }

    /** Close one tab and its shell. */
    function termCloseTab(tab) {
      if (tab.id) {
        fetch(API + "/term", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "close", id: tab.id }),
        }).catch(function () {});
      }
      var index = termTabs.indexOf(tab);
      if (index >= 0) termTabs.splice(index, 1);
      if (termActiveKey === tab.key) {
        var next = termTabs[Math.min(index, termTabs.length - 1)];
        termActiveKey = next ? next.key : null;
      }
    }

    var GLASS_IMAGE_DB = "dsh-file-explorer:glass";
    var GLASS_IMAGE_STORE = "images";
    var GLASS_RECENT_LIMIT = 5;
    function glassImageOpen() {
      return new Promise(function (resolve, reject) {
        if (typeof indexedDB === "undefined") { reject(new Error("IndexedDB unavailable")); return; }
        var request = indexedDB.open(GLASS_IMAGE_DB, 1);
        request.onupgradeneeded = function () {
          var db = request.result;
          if (!db.objectStoreNames.contains(GLASS_IMAGE_STORE)) db.createObjectStore(GLASS_IMAGE_STORE, { keyPath: "id" });
        };
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { reject(request.error || new Error("IndexedDB open failed")); };
      });
    }
    function glassImageAll() {
      return glassImageOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          var request = db.transaction(GLASS_IMAGE_STORE, "readonly").objectStore(GLASS_IMAGE_STORE).getAll();
          request.onsuccess = function () {
            resolve((request.result || []).sort(function (a, b) { return (b.at || 0) - (a.at || 0); }));
          };
          request.onerror = function () { reject(request.error); };
        });
      });
    }
    function glassImageGet(id) {
      return glassImageOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          var request = db.transaction(GLASS_IMAGE_STORE, "readonly").objectStore(GLASS_IMAGE_STORE).get(id);
          request.onsuccess = function () { resolve(request.result || null); };
          request.onerror = function () { reject(request.error); };
        });
      });
    }
    function glassImagePut(row) {
      return glassImageOpen().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction(GLASS_IMAGE_STORE, "readwrite");
          tx.oncomplete = function () { resolve(row); };
          tx.onerror = function () { reject(tx.error); };
          tx.objectStore(GLASS_IMAGE_STORE).put(row);
        });
      });
    }
    function glassImageSetFit(id, fit) {
      return glassImageGet(id).then(function (row) {
        if (!row) return null;
        row.fit = glassImageFitSpec(fit).id;
        return glassImagePut(row);
      });
    }
    function glassImagePrune() {
      return glassImageAll().then(function (rows) {
        var keep = rows.slice(0, GLASS_RECENT_LIMIT);
        var drop = rows.slice(GLASS_RECENT_LIMIT);
        if (!drop.length) return keep;
        return glassImageOpen().then(function (db) {
          return new Promise(function (resolve, reject) {
            var tx = db.transaction(GLASS_IMAGE_STORE, "readwrite");
            var store = tx.objectStore(GLASS_IMAGE_STORE);
            drop.forEach(function (row) { store.delete(row.id); });
            tx.oncomplete = function () { resolve(keep); };
            tx.onerror = function () { reject(tx.error); };
          });
        });
      });
    }

    function glassImageHash(blob) {
      if (!blob || typeof blob.arrayBuffer !== "function") return Promise.resolve("");
      return blob.arrayBuffer().then(function (buffer) {
        if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
          return crypto.subtle.digest("SHA-256", buffer).then(function (digest) {
            var bytes = new Uint8Array(digest);
            var out = "";
            for (var i = 0; i < bytes.length; i += 1) out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
            return out;
          });
        }
        var view = new Uint8Array(buffer);
        var hash = 2166136261;
        for (var j = 0; j < view.length; j += 1) {
          hash ^= view[j];
          hash = Math.imul(hash, 16777619);
        }
        return "fnv" + (hash >>> 0).toString(16);
      }).catch(function () { return ""; });
    }
    function glassImageWithHashes(rows) {
      return Promise.all((rows || []).map(function (row) {
        if (row.hash) return Promise.resolve(row);
        return glassImageHash(row.blob).then(function (hash) {
          if (!hash) return row;
          row.hash = hash;
          return glassImagePut(row).then(function () { return row; });
        });
      }));
    }
    function glassImageMaintain(currentId) {
      return glassImageAll().then(glassImageWithHashes).then(function (rows) {
        var seen = {};
        var keep = [];
        var drop = [];
        rows.forEach(function (row) {
          var key = row.hash || ("name:" + String(row.name || "") + ":" + (row.blob && row.blob.size ? row.blob.size : 0));
          if (!seen[key]) { seen[key] = row; keep.push(row); return; }
          if (row.id === currentId) {
            var previous = seen[key];
            var index = keep.indexOf(previous);
            if (index !== -1) keep[index] = row;
            drop.push(previous);
            seen[key] = row;
          } else {
            drop.push(row);
          }
        });
        var limited = keep.slice(0, GLASS_RECENT_LIMIT);
        if (currentId && limited.every(function (row) { return row.id !== currentId; })) {
          var current = keep.filter(function (row) { return row.id === currentId; })[0];
          if (current) limited = [current].concat(limited.filter(function (row) { return row.id !== currentId; })).slice(0, GLASS_RECENT_LIMIT);
        }
        var keepIds = limited.map(function (row) { return row.id; });
        keep.forEach(function (row) { if (keepIds.indexOf(row.id) === -1) drop.push(row); });
        if (!drop.length) return limited;
        return glassImageOpen().then(function (db) {
          return new Promise(function (resolve, reject) {
            var tx = db.transaction(GLASS_IMAGE_STORE, "readwrite");
            var store = tx.objectStore(GLASS_IMAGE_STORE);
            drop.forEach(function (row) { store.delete(row.id); });
            tx.oncomplete = function () { resolve(limited); };
            tx.onerror = function () { reject(tx.error); };
          });
        });
      });
    }
    function glassImageRemember(file, fit) {
      return glassImageHash(file).then(function (hash) {
        return glassImageAll().then(glassImageWithHashes).then(function (rows) {
          var existing = null;
          if (hash) {
            for (var i = 0; i < rows.length; i += 1) {
              if (rows[i].hash === hash) { existing = rows[i]; break; }
            }
          }
          if (existing) {
            if (existing.fit !== fit) {
              existing.fit = fit;
              return glassImagePut(existing).then(function () { return glassImageMaintain(existing.id); }).then(function () { return { row: existing, reused: true }; });
            }
            return glassImageMaintain(existing.id).then(function () { return { row: existing, reused: true }; });
          }
          var id = "g" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
          var row = { id: id, blob: file, name: file.name || "image", fit: fit, at: Date.now(), hash: hash };
          return glassImagePut(row).then(function () { return glassImageMaintain(id); }).then(function () {
            return { row: row, reused: false };
          });
        });
      });
    }

    /**
     * Give every icon-only plugin control the same tooltip. Existing
     * aria-label/title text is mirrored to data-tip and the dfx-tip class as
     * controls appear (including menus and dialogs rendered into portals).
     */
    function installTooltipEnhancer() {
      if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
      var selector = 'button, [role="button"], [role="switch"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="radio"], a[href], summary';
      var scopes = '.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay, .dfx-searchpanel, .dfx-term-hist, .dfx-term-text-pop';
      var scheduled = false;
      var timer = 0;
      var pendingScopes = [];
      var addScope = function (scope) {
        if (scope && pendingScopes.indexOf(scope) === -1) pendingScopes.push(scope);
      };
      var collect = function (node) {
        if (!node || node.nodeType !== 1) return false;
        var scope = node.closest ? node.closest(scopes) : null;
        if (scope) { addScope(scope); return true; }
        if (node.querySelectorAll) {
          var found = null;
          try { found = node.querySelectorAll(scopes); } catch (error) { return false; }
          for (var i = 0; i < found.length; i += 1) addScope(found[i]);
          return found.length > 0;
        }
        return false;
      };

      // A real top-layer popover is used for the hint. Pseudo-elements are
      // clipped by every overflow:hidden sidebar, settings card and dialog.
      var bubble = null;
      var bubbleFor = null;
      var showTimer = 0;
      var ensureBubble = function () {
        if (bubble && bubble.isConnected) return bubble;
        bubble = document.createElement("div");
        bubble.className = "dfx-tip-pop";
        bubble.setAttribute("role", "tooltip");
        bubble.setAttribute("aria-hidden", "true");
        bubble.setAttribute("popover", "manual");
        document.body.appendChild(bubble);
        return bubble;
      };
      var hideBubble = function () {
        if (bubble) {
          try {
            if (bubble.matches(":popover-open") && typeof bubble.hidePopover === "function") bubble.hidePopover();
          } catch (error) { /* already closed or unsupported */ }
          bubble.style.visibility = "hidden";
        }
        bubbleFor = null;
      };
      var clearTip = function () {
        if (showTimer) { window.clearTimeout(showTimer); showTimer = 0; }
        if (bubbleFor || (bubble && bubble.style.visibility === "visible")) hideBubble();
      };
      var showBubble = function (trigger) {
        if (!trigger || trigger.isConnected === false) { hideBubble(); return; }
        var label = trigger.getAttribute("data-tip") || "";
        if (!label) { hideBubble(); return; }
        var node = ensureBubble();
        node.textContent = label;
        node.style.visibility = "hidden";
        try {
          if (typeof node.showPopover === "function") {
            if (node.matches(":popover-open")) node.hidePopover();
            node.showPopover();
          }
        } catch (error) { /* keep it hidden when the browser has no popover API */ }
        var nr = node.getBoundingClientRect();
        var r = trigger.getBoundingClientRect();
        var gap = 7;
        var margin = 8;
        var left = trigger.classList.contains("dfx-tip--right")
          ? r.right - nr.width
          : r.left + (r.width - nr.width) / 2;
        left = Math.max(margin, Math.min(left, Math.max(margin, window.innerWidth - nr.width - margin)));
        var above = !!(trigger.closest && trigger.closest(".dfx-set-row"));
        var top = above ? r.top - nr.height - gap : r.bottom + gap;
        if (above && top < margin && r.bottom + gap + nr.height <= window.innerHeight - margin) top = r.bottom + gap;
        if (!above && top + nr.height > window.innerHeight - margin) top = r.top - nr.height - gap;
        top = Math.max(margin, Math.min(top, Math.max(margin, window.innerHeight - nr.height - margin)));
        node.style.left = Math.round(left) + "px";
        node.style.top = Math.round(top) + "px";
        node.style.visibility = "visible";
      };
      var queueTip = function (trigger) {
        if (!trigger || trigger === bubbleFor) return;
        clearTip();
        bubbleFor = trigger;
        showTimer = window.setTimeout(function () {
          showTimer = 0;
          if (bubbleFor === trigger) showBubble(trigger);
        }, 150);
      };
      var onPointerOver = function (event) {
        var target = event.target && event.target.closest ? event.target.closest(".dfx-tip") : null;
        if (target) queueTip(target);
        else if (bubbleFor) clearTip();
      };
      var onPointerOut = function (event) {
        if (!bubbleFor) return;
        var to = event.relatedTarget;
        if (to && bubbleFor.contains && bubbleFor.contains(to)) return;
        clearTip();
      };
      var onFocusIn = function (event) {
        var target = event.target && event.target.closest ? event.target.closest(".dfx-tip") : null;
        if (!target) return;
        var keyboard = true;
        try { keyboard = target.matches(":focus-visible"); } catch (error) { keyboard = true; }
        if (keyboard) queueTip(target);
      };
      var onFocusOut = function (event) {
        if (!bubbleFor) return;
        var to = event.relatedTarget;
        if (to && bubbleFor.contains && bubbleFor.contains(to)) return;
        clearTip();
      };
      var onPointerDown = function () { if (bubbleFor) clearTip(); };
      var onViewportChange = function () { if (bubbleFor) clearTip(); };

      var scan = function () {
        scheduled = false;
        var roots = pendingScopes;
        pendingScopes = [];
        if (roots.length === 0) roots = [document];
        for (var r = 0; r < roots.length; r += 1) {
          var root = roots[r];
          if (root !== document && root.isConnected === false) continue;
          var nodes;
          try { nodes = root.querySelectorAll(selector); } catch (error) { continue; }
          for (var i = 0; i < nodes.length; i += 1) {
            var el = nodes[i];
            if (el.classList.contains("dfx-tip") && el.hasAttribute("data-tip")) continue;
            var visible = "";
            try { visible = String(el.innerText || "").trim(); } catch (error) { visible = ""; }
            if (visible && !el.hasAttribute("data-tip")) continue;
            var label = el.getAttribute("data-tip") || el.getAttribute("aria-label") || el.getAttribute("title") || "";
            if (!label) continue;
            if (!el.hasAttribute("data-tip")) el.setAttribute("data-tip", label);
            if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
            el.classList.add("dfx-tip");
          }
        }
        if (bubbleFor && bubbleFor.isConnected === false) clearTip();
      };
      var schedule = function () {
        if (scheduled) return;
        scheduled = true;
        var raf = typeof window !== "undefined" && window.requestAnimationFrame;
        timer = raf ? window.requestAnimationFrame(scan) : setTimeout(scan, 0);
      };
      var observer = new MutationObserver(function (records) {
        var relevant = false;
        for (var i = 0; i < records.length; i += 1) {
          var record = records[i];
          if (record.target && collect(record.target)) relevant = true;
          if (record.type === "childList") {
            for (var j = 0; j < record.addedNodes.length; j += 1) {
              if (collect(record.addedNodes[j])) relevant = true;
            }
          }
        }
        if (relevant) schedule();
      });

      try {
        observer.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-label", "title"] });
      } catch (error) { return undefined; }
      document.addEventListener("pointerover", onPointerOver, true);
      document.addEventListener("pointerout", onPointerOut, true);
      document.addEventListener("pointerdown", onPointerDown, true);
      document.addEventListener("focusin", onFocusIn, true);
      document.addEventListener("focusout", onFocusOut, true);
      document.addEventListener("scroll", onViewportChange, true);
      window.addEventListener("resize", onViewportChange);
      window.addEventListener("blur", onViewportChange);
      scan();

      return function () {
        try { observer.disconnect(); } catch (error) { /* already disconnected */ }
        document.removeEventListener("pointerover", onPointerOver, true);
        document.removeEventListener("pointerout", onPointerOut, true);
        document.removeEventListener("pointerdown", onPointerDown, true);
        document.removeEventListener("focusin", onFocusIn, true);
        document.removeEventListener("focusout", onFocusOut, true);
        document.removeEventListener("scroll", onViewportChange, true);
        window.removeEventListener("resize", onViewportChange);
        window.removeEventListener("blur", onViewportChange);
        if (showTimer) { window.clearTimeout(showTimer); showTimer = 0; }
        hideBubble();
        if (bubble && bubble.parentNode) bubble.parentNode.removeChild(bubble);
        bubble = null;
        if (timer) {
          try {
            if (typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(timer);
            else clearTimeout(timer);
          } catch (error) { /* timer already fired */ }
        }
      };
    }
    /** DSH workspace service (from ctx.workspaces), filled in by apply(). */
    var workspacesRef = { current: null };

    /** DSH layout service (from ctx.layout), used to go back to the conversation. */
    var layoutRef = { current: null };

    /** DSH theme service (from ctx.theme), used for the optional window vibrancy. */
    var themeRef = { current: null };

    /** File kinds the conversation can take as an attachment. */
    var ATTACH_KINDS = { image: 1, text: 1, pdf: 1, word: 1, excel: 1, ppt: 1 };

    /** localStorage key holding the list column widths. */
    var COLUMNS_KEY = "dsh-file-explorer:columns";

    /** Default widths for the fixed columns (名称 shares whatever is left). */
    var COLUMN_DEFAULT = { type: 104, size: 92, mtime: 148, birthtime: 148, atime: 148 };

    /** localStorage key holding the chosen view mode. */
    var VIEW_KEY = "dsh-file-explorer:view";

    /** localStorage key holding the remembered sort field and direction. */
    var SORT_KEY = "dsh-file-explorer:sort";

    /** The ways a folder can be shown, in switcher order. */
    var VIEW_MODES = ["icons", "list", "grouped"];
    /** Sort fields accepted by the sort menu. */
    var SORT_FIELDS = ["name", "size", "type", "mtime", "birthtime", "atime"];

    /** localStorage key holding the grouped-view look. */
    var GROUP_KEY = "dsh-file-explorer:groupstyle";

    /** The looks offered for the 分类 view. */
    var GROUP_STYLES = [
      { id: "card", label: "卡片" },
      { id: "grid", label: "网格" },
    ];

    /** Ways a custom glass background image can fill its layer. */
    var GLASS_IMAGE_FITS = [
      { id: "fill", label: "填充", size: "cover", position: "center", repeat: "no-repeat" },
      { id: "fit", label: "适应", size: "contain", position: "center", repeat: "no-repeat" },
      { id: "stretch", label: "拉伸", size: "100% 100%", position: "center", repeat: "no-repeat" },
      { id: "center", label: "居中", size: "auto", position: "center", repeat: "no-repeat" },
      { id: "tile", label: "平铺", size: "auto", position: "left top", repeat: "repeat" },
    ];
    function glassImageFitSpec(value) {
      for (var i = 0; i < GLASS_IMAGE_FITS.length; i += 1) {
        if (GLASS_IMAGE_FITS[i].id === value) return GLASS_IMAGE_FITS[i];
      }
      return GLASS_IMAGE_FITS[0];
    }

    /** Labels and icons for the view switcher. */
    var VIEW_OPTIONS = [
      { id: "icons", label: "图标", icon: "viewGrid" },
      { id: "list", label: "列表", icon: "viewList" },
      { id: "grouped", label: "分类", icon: "viewGrouped" },
    ];


    /** localStorage key holding the sidebar layout (open flag and width). */
    var SIDEBAR_KEY = "dsh-file-explorer:sidebar";

    /** localStorage key holding the user's favourite folders. */
    var FAVORITES_KEY = "dsh-file-explorer:favorites";

    /** Icon shape per well-known folder id. */
    var SHORTCUT_ICONS = {
      desktop: "desktop",
      documents: "doc",
      downloads: "download",
      pictures: "picture",
      music: "music",
      videos: "movie",
      home: "home",
      trash: "trash",
    };

    /** Icon tint per well-known folder, so the places read at a glance. */
    var FAVORITE_TINT = "#b7791f";

    var SHORTCUT_TINTS = {
      desktop: "#5c7cfa",
      documents: "#2f6fed",
      downloads: "#2f9e44",
      pictures: "#e8590c",
      music: "#c2255c",
      videos: "#7048e8",
      home: "#0b7285",
      trash: "#868e96",
    };

    /** Sidebar width bounds and the width a fresh install starts with. */
    var SIDEBAR_MIN = 190;
    var SIDEBAR_MAX = 360;
    var SIDEBAR_DEFAULT = 232;

    /**
     * Read a JSON value out of localStorage, falling back when it is absent or
     * corrupt.
     * @param {string} key - storage key
     * @param {*} fallback - value when nothing usable is stored
     * @returns {*} parsed value
     */
    function readStoredJson(key, fallback) {
      try {
        if (!window.localStorage) return fallback;
        var raw = window.localStorage.getItem(key);
        if (!raw) return fallback;
        var value = JSON.parse(raw);
        return value === null || value === undefined ? fallback : value;
      } catch (error) {
        return fallback;
      }
    }

    /**
     * Persist a JSON value; failures (quota, private mode) are ignored.
     * @param {string} key - storage key
     * @param {*} value - value to write
     * @returns {void}
     */
    function storeJson(key, value) {
      try {
        if (window.localStorage) window.localStorage.setItem(key, JSON.stringify(value));
      } catch (error) { /* the session keeps working without persistence */ }
    }

    /** localStorage key holding the interface language preference. */
    var LANG_KEY = "dsh-file-explorer:lang";

    /** Language choices offered in 选项. */
    var LANGUAGES = [
      { id: "auto", label: "自动" },
      { id: "zh", label: "中文" },
      { id: "en", label: "英文" },
    ];

    /** English copy, keyed by the Chinese source string. */
    var EN = {
      "图标": "Icons",
      "列表": "List",
      "分类": "Grouped",
      "远程访问 · 本机操作已隐藏": "Remote access · desktop actions hidden",
      "运行环境": "Environment",
      "本地模式": "Local",
      "桌面端": "Desktop",
      "Web 端": "Web",
      "本地模式：浏览器与 DSH 主机在同一台机器上，可使用本机应用、终端和访达操作": "Local mode: the browser runs on the DSH host, so desktop apps, terminal and Finder actions are available",
      "远程模式：通过远程连接访问，本机应用、终端和访达操作已隐藏": "Remote mode: connected remotely, desktop actions are hidden",
      "桌面端：运行在 DeepSeek Harness 桌面应用中": "Desktop: running inside the DeepSeek Harness desktop app",
      "Web 端：运行在浏览器中": "Web: running in a browser",
      "这些操作会作用在运行 DSH 的那台机器上，已隐藏": "These act on the machine running DSH, so they are hidden here",
      "分类视图": "Grouped view",
      "分组外观": "Group look",
      "卡片": "Cards",
      "网格": "Grid",
      "滑动": "Slide",
      "淡入": "Fade",
      "缩放": "Zoom",
      "上浮": "Rise",
      "回弹": "Bounce",
      "文件夹": "Folder",
      "文本文件": "Text",
      "图片": "Image",
      "PDF 文档": "PDF",
      "Word 文档": "Word",
      "Excel 表格": "Excel",
      "PPT 演示": "PowerPoint",
      "压缩包": "Archive",
      "音频": "Audio",
      "视频": "Video",
      "二进制文件": "Binary",
      "文件": "File",
      "响应无法解析": "Unreadable response",
      "取消": "Cancel",
      "确定": "OK",
      "作者": "Author",
      "版本": "Version",
      "仓库地址": "Repository",
      "关于 文件管理器": "About File Explorer",
      "关闭关于": "Close about",
      "文件管理器": "File Explorer",
      "检查更新": "Check for updates",
      "版本更新": "Updates",
      "本次更新": "What's new",
      "完整日志": "Full changelog",
      "在 GitHub 查看": "View on GitHub",
      "复制版本号": "Copy version",
      "已复制": "Copied",
      "版本历史": "Version history",
      "全部发布": "All releases",
      "当前": "Current",
      "构建": "Build",
      "已检查": "checked just now",
      "尚未检查更新": "not checked yet",
      "未检查": "Not checked",
      "已是最新": "Up to date",
      "启动时自动检查更新": "Check for updates on launch",
      "启动行为": "Startup",
      "打开位置、恢复与隐藏文件": "Start folder, restore behaviour and hidden files",
      "打开位置": "Start location",
      "打开面板时进入": "Folder to open first",
      "上次": "Last folder",
      "上次目录": "Last folder",
      "主目录": "Home",
      "工作区": "Workspace",
      "恢复上次位置": "Restore last folder",
      "回到离开时的目录": "Reopen where you left off",
      "恢复上次视图": "Restore last view",

      "删除时间": "Deleted at",
      "原位置": "Original location",
      "删除于": "Deleted",
      "沿用图标与排序": "Keep icon/list mode and sorting",
      "恢复侧栏与面板": "Restore sidebar and pane",
      "沿用宽度与右栏": "Keep sidebar width and right pane",
      "DSH 启动即展开": "Open as soon as DSH starts",
      "打开左侧面板": "Open left panel",
      "打开右侧面板": "Open right panel",
      "启动时沿用上次的侧栏与预览状态": "Restore the previous sidebar and preview state on launch",
      "DSH 启动时展开文件管理器": "Open File Explorer when DSH starts",
      "新": "New",
      "启动时显示快捷栏与常用位置": "Show the shortcut sidebar and favourite places on startup",
      "启动时显示文件预览与属性": "Show file preview and properties on startup",
      "启动时打开文件管理器": "Open File Explorer on startup",
      "DSH 启动时直接进入文件管理器": "Go straight to File Explorer when DSH starts",
      "此目录不在默认访问范围内": "This folder is outside the default access range",
      "默认可以访问主目录、DSH 已登记的工作区和回收站。要进入这里，请开启增强访问。": "By default, File Explorer can access your home folder, registered DSH workspaces and the Trash. Turn on Enhanced access to enter this folder.",
      "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后会自动重新加载此目录。": "Open Startup & Restore → File access range to turn on Enhanced access. Enhanced access is still limited by OS permissions; this folder reloads automatically after enabling it.",
      "此文件不在默认访问范围内": "This file is outside the default access range",
      "默认可以访问主目录、DSH 已登记的工作区和回收站。要打开它，请开启增强访问。": "By default, File Explorer can access your home folder, registered DSH workspaces and the Trash. Turn on Enhanced access to open this file.",
      "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后会自动重新预览此文件。": "Open Startup & Restore → File access range to turn on Enhanced access. Enhanced access is still limited by OS permissions; this file preview reloads automatically after enabling it.",
      "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后可重新预览此文件。": "Open Startup & Restore → File access range to turn on Enhanced access. Enhanced access is still limited by OS permissions; reopen the preview after enabling it.",
      "前往访问范围设置": "Open access settings",
      "回到主目录": "Go to home",
      "保存访问范围设置失败：{reason}": "Failed to save the access range setting: {reason}",
      "插件启动设置": "Plugin startup settings",
      "文件访问范围": "File access scope",
      "打开文件管理器时使用的访问范围；增强模式仍受系统权限限制。": "Access scope used when File Explorer opens; Enhanced still follows OS permissions.",
      "推荐": "Recommended",
      "增强": "Enhanced",
      "需确认": "Needs confirmation",
      "只浏览用户主目录，以及 DSH 中已登记的工作区": "Only your home folder and workspaces registered in DSH",
      "包括其他盘符、外接盘和网络位置；仍受系统权限限制": "Other drives, external disks and network locations; OS permissions still apply",
      "切换后立即生效": "Applies immediately after switching",
      "开启增强访问？": "Enable enhanced access?",
      "文件管理器将可以浏览系统允许访问的所有目录，包括其他盘符、外接盘和网络位置。": "File Explorer can browse every folder the OS allows, including other drives, external disks and network locations.",
      "仍受系统权限限制，不会绕过密码或权限。读取、写入、移动和删除等操作会直接作用于所选文件。": "OS permissions still apply; passwords and access controls are not bypassed. Read, write, move and delete actions apply directly to the selected files.",
      "我了解增强访问的范围": "I understand the scope of enhanced access",
      "勾选后可开启": "Tick to enable",
      "开启增强访问": "Enable enhanced access",
      "主目录（$HOME）+ DSH 工作区": "Home ($HOME) + DSH workspaces",
      "系统允许访问的全部目录": "All folders the OS allows",
      "打开 DSH 后静默检查一次，发现新版本才提示": "Check once silently after DSH starts",
      "更新会安装到当前 DSH profile，重启 DSH 后生效": "The update installs into the current DSH profile and takes effect after a restart",
      "新增": "New",
      "修复": "Fix",
      "检查更新与当前版本": "Check for updates and see the version",
      "作者、许可与项目链接": "Author, licence and project links",
      "保持最新": "Stay current",
      "作者、许可与链接": "Author, licence and links",
      "（重启 DSH 后可一键更新）": "(restart DSH to enable one-click update)",
      "检查失败：网络不可用": "Check failed: no network",
      "宿主还没有这个接口，请重启 DSH 后再试": "The host does not expose this endpoint yet — restart DSH and retry",
      "响应无法解析": "The response could not be parsed",
      "从 npm 获取最新版本": "Fetch the latest version from npm",
      "发现新版本": "New version",
      "已是最新版本": "Up to date",
      "检查": "Check",
      "检查中…": "Checking…",
      "立即更新": "Update now",
      "已安装": "Installed",
      "更新到 {version}": "Update to {version}",
      "更新到 {version}？安装后需要重启 DSH 生效。": "Update to {version}? DSH must be restarted after installation.",
      "安装中…": "Installing…",
      "，重启 DSH 后生效": ", restart DSH to apply",
      "更新失败": "Update failed",
      "仍然更新？": "Update anyway?",
      "安装信息与链接": "Install details and links",
      "构建日期": "Build date",
      "由包内 package.json 的修改时间推导": "Taken from package.json's modification time",
      "链接": "Links",
      "仓库": "Repository",
      "主页": "Homepage",
      "反馈": "Issues",
      "仓库、主页与问题反馈": "Repository, homepage and issue tracker",
      "许可证": "License",
      "开源协议与作者": "Open-source licence and author",
      "DSH 里的文件工作台": "The file workbench inside DSH",
      "浏览 · 预览 · 编辑 · 整理 —— 并把文件直接交给 Agent": "Browse · preview · edit · organise — and hand files straight to the agent.",
      "预览": "Preview",
      "详情": "Details",
      "隐藏": "Hidden",
      "选项": "Options",
      "关闭选项": "Close options",
      "显示": "Display",
      "显示隐藏文件": "Show hidden files",
      "视图": "View",
      "文件显示方式": "Files shown as",
      "右侧面板": "Right pane",
      "右侧面板默认内容": "Right pane default",
      "宽度、常用目录与右侧面板": "Width, places and the right pane",
      "显示内容": "Showing",
      "切换动画": "Transitions",
      "翻书": "Page flip",
      "搜索与Git": "Search & Git",
      "3D翻书": "3D page flip",
      "2D翻书": "2D page flip",
      "切换文件夹或文件窗口时": "When switching folders or windows",
      "进入 / 退出文件夹时的动画": "Animation when entering or leaving a folder",
      "系统开启「减弱动态效果」时自动关闭动画。": "Turned off automatically when the system asks for reduced motion.",
      "完成": "Done",
      "无法读取目录": "Cannot read the folder",
      "无法读取文件": "Cannot read the file",
      "无法读取详情": "Cannot read the details",
      "操作失败": "The operation failed",
      "剪贴板不可用": "Clipboard unavailable",
      "复制失败": "Copy failed",
      "先选择文件或文件夹": "Select a file or folder first",
      "请求失败": "Request failed",
      "移到废纸篓": "Move to Trash",
      "无法显示": "Cannot reveal",
      "已在访达中显示": "Revealed in Finder",
      "此平台不支持显示": "Revealing is not supported on this platform",
      "无法在访达中显示": "Cannot reveal in Finder",
      "无法打开": "Cannot open",
      "剪贴板是空的": "The clipboard is empty",
      "已拷贝到当前文件夹": "Copied into this folder",
      "新建文件夹": "New folder",
      "将 {n} 个项目复制到以下位置": "Copy {n} items to:",
      "将 {n} 个项目移动到以下位置": "Move {n} items to:",
      "快捷位置": "Quick places",
      "显示隐藏文件夹": "Show hidden folders",
      "不显示隐藏文件夹": "Hide hidden folders",
      "隐藏隐藏文件夹": "Hide hidden folders",
      "隐藏文件夹已折叠": "Hidden folders are collapsed",
      "复制到此处": "Copy here",
      "移动到此处": "Move here",
      "文件已存在时：": "When a file exists:",
      "跳过": "Skip",
      "覆盖": "Overwrite",
      "保留": "Keep both",
      "文件夹名称": "Folder name",
      "未命名文件夹": "untitled folder",
      "创建": "Create",
      "已新建文件夹": "Folder created",
      "新建文件": "New file",
      "文件名称": "File name",
      "未命名.txt": "untitled.txt",
      "已新建文件": "File created",
      "重新命名": "Rename",
      "新名称": "New name",
      "已重新命名": "Renamed",
      "已复制路径": "Path copied",
      "已复制名称": "Name copied",
      "已复制副本": "Copy created",
      "复制副本": "Duplicate",
      "重命名只针对单个条目": "Rename works on one entry at a time",
      "新建文件夹…": "New folder…",
      "新建文件…": "New file…",
      "名称": "Name",
      "大小": "Size",
      "修改时间": "Modified",
      "全部选择": "Select all",
      "全部取消": "Deselect all",
      "反向选择": "Invert selection",
      "撤销": "Undo",
      "关于": "About",
      "打开": "Open",
      "显示详情": "Show details",
      "复制": "Copy",
      "复制副本文件": "Duplicate file",
      "重命名": "Rename",
      "重命名（仅单个）": "Rename (single item only)",
      "目标文件夹": "Destination folder",
      "新建文件夹": "New folder",
      "已新建文件夹：{name}": "Created folder: {name}",
      "折叠": "Collapse",
      "展开": "Expand",
      "没有子文件夹": "No subfolders",
      "无法读取文件夹": "Cannot read this folder",
      "新建文件夹失败": "New folder failed",
      "复制到": "Copy to",
      "移动到": "Move to",
      "复制到…": "Copy to…",
      "复制到 / 移动到": "Copy / Move",
      "压缩": "Compress",
      "压缩与解压": "Compress & Extract",
      "移动到…": "Move to…",
      "压缩文件路径": "Archive path",
      "添加到压缩文件": "Add to archive",
      "添加": "Add",
      "收藏文件": "Favorite",
      "取消收藏文件": "Unfavorite",
      "已复制 {n} 项": "Copied {n} items",
      "已移动 {n} 项": "Moved {n} items",
      "已添加到压缩文件：{name}": "Added to archive: {name}",
      "下载到本地": "Download",
      "文件预览": "Preview file",
      "仅当前项": "Current item only",
      "已选 {n} 项": "{n} selected",
      "已复制 {n} 个路径": "Copied {n} paths",
      "已复制 {n} 个相对路径": "Copied {n} relative paths",
      "已复制 {n} 个名称": "Copied {n} names",
      "已复制 {n} 项副本": "Duplicated {n} items",
      "不支持的文件": "Unsupported file",
      "不支持的预览文件": "Preview not supported for this file",
      "解压到…": "Extract to…",
      "全部解压缩": "Extract all",
      "解压": "Extract",
      "已解压到：{name}": "Extracted to: {name}",
      "已解压 {n} 个压缩包": "Extracted {n} archives",
      "有 {n} 个压缩包解压失败": "{n} archives failed to extract",
      "在文件或文件夹上右键即可收藏": "Right-click a file or folder to favorite it",
      "“{name}”将移到远端主机的废纸篓，可从远端回收站找回。": "“{name}” will move to the remote Trash and can be restored from it.",
      "选中的 {n} 项将移到远端主机的废纸篓，可从远端回收站找回。": "The {n} selected items will move to the remote Trash and can be restored from it.",
      "用默认应用打开": "Open with default app",
      "在访达中显示": "Reveal in Finder",
      "在文件管理器中打开": "Open in File Explorer",
      "在文件管理器中显示": "Show in File Explorer",
      "重新命名…": "Rename…",
      "拷贝": "Copy",
      "剪切": "Cut",
      "复制路径": "Copy path",
      "复制名称": "Copy name",
      "添加到会话": "Add to conversation",
      "引用到输入框": "Mention in the composer",
      "[dsh-file-explorer] 引用到输入框失败：": "Could not reference the file in the composer:",
      "添加为工作区": "Add as workspace",
      "终端": "Terminal",
      "新建终端": "New terminal",
      "向左滚动标签": "Scroll tabs left",
      "向右滚动标签": "Scroll tabs right",
      "常用": "Places",
      "收藏": "Favourites",
      "取消收藏": "Remove from favourites",
      "收藏中": "Pinned",
      "只能收藏文件夹": "Only folders can be pinned",
      "{n} 处变更": "{n} changed",
      "全部": "All",
      "还原文件": "Put back",
      "设置": "Settings",
      "关闭设置": "Close settings",
      "通用": "General",
      "外观": "Appearance",
      "侧栏": "Sidebar",
      "侧栏与预览": "Sidebar & preview",
      "预览": "Preview",
      "工具": "Tools",
      "关于": "About",
      "启动与恢复": "Startup",
      "语言与动画": "Language & motion",
      "列表与图标": "List & icons",
      "版本与更新": "Version & updates",
      "DSH 版本": "DSH version",
      "当前 DeepSeek Harness 版本": "Current DeepSeek Harness version",
      "显示方式": "Layout",
      "分组外观": "Group style",
      "列表密度": "Density",
      "图标尺寸": "Icon size",
      "侧栏宽度": "Sidebar width",
      "显示侧栏": "Show sidebar",
      "显示与排序": "Display & sorting",
      "显示与布局": "Display & layout",
      "显示规则、分组与默认视图": "Display rules, grouping and default view",
      "布局、视图与文件显示": "Layout, view and file display",
      "颜色、文字与玻璃材质": "Color, text and glass material",
      "布局预设": "Layout presets",
      "一键调整视图、分组、密度与图标大小": "Adjusts view, grouping, density and icon size in one click",
      "隐藏扩展名": "Hide extensions",
      "文件名后不显示 .md / .xlsx 等后缀": "Hide .md / .xlsx suffixes after file names",
      "关闭后左侧快捷栏与常用位置一起隐藏": "Hide the left shortcut rail together with 常用位置",
      "默认显示内容": "Default pane",
      "点选即预览": "Preview on click",
      "终端字号": "Terminal font size",
      "终端配色": "Terminal theme",
      "文字配色": "Text colours",
      "玻璃背景": "Glass background",
      "玻璃质感": "Glass material",
      "静光": "Still",
      "暗夜": "Night",
      "主题风格": "Theme style",
      "属性": "Properties",
      "展开全部": "Show all",
      "没有图片预览": "No image previews",
      "收起": "Collapse",
      "修改": "Modified",
      "远程模式": "Remote",
      "整体视觉风格；玻璃设置仅在玻璃主题下生效": "Overall visual style; glass settings apply only to the glass theme",
      "默认": "Default",
      "玻璃": "Glass",
      "仅玻璃主题显示；与背景图片二选一": "Shown for the glass theme only; choose one: a glass background or a background image",
      "仅玻璃主题生效": "Glass theme only",
      "调高后更透出桌面；仅玻璃主题生效": "Higher values reveal more of the desktop; glass theme only",
      "调高后更透出桌面；仅玻璃主题生效（静光、暗夜背景固定为满底图）": "Higher values reveal more of the desktop; glass theme only (the Still and Night backgrounds stay opaque)",
      "背景透明度": "Background transparency",
      "展开分组": "Expand section",
      "背景图片": "Background image",
      "文字风格": "Text style",
      "只改文字颜色，不改字体；普通模式和玻璃模式同时生效": "Changes text ink only, in both normal and glass modes",
      "墨蓝": "Ink blue",
      "纯墨": "Pure ink",
      "暖灰": "Warm gray",
      "海盐青": "Sea salt teal",
      "藕荷紫": "Lilac",
      "跟随 DSH": "Follow DSH",
      "选择背景图片": "Choose background image",
      "图片适配": "Image fit",
      "图片适配的显示方式": "How the custom background image is displayed",
      "自定义背景图片的显示方式": "How the custom background image is displayed",
      "仅玻璃质感开启时生效；与背景图片二选一": "Only applies in glass mode; choose either a color or an image",
      "与玻璃背景二选一；支持填充 / 适应 / 拉伸 / 居中 / 平铺": "Alternative to the glass background; fill, fit, stretch, center or tile",
      "选择图片": "Choose image",
      "更换图片": "Replace image",
      "清除": "Clear",
      "近期背景": "Recent backgrounds",
      "点击快速应用图片与适配方式": "Click to quickly apply an image and its fit mode",
      "选择图片后会出现在这里": "Chosen images will appear here",
      "读取中…": "Loading…",
      "请选择图片文件": "Please choose an image file",
      "图片过大": "Image is too large",
      "背景图片保存失败": "Could not save the background image",
      "未设置": "Not set",
      "自定义图片": "Custom image",
      "填充": "Fill",
      "适应": "Fit",
      "拉伸": "Stretch",
      "居中": "Center",
      "平铺": "Tile",
      "折叠分组": "Collapse section",
      "玻璃材质外观，只影响观感": "Glass material appearance only; does not change behaviour",
      "仅玻璃质感开启时生效": "Only applies when glass material is enabled",
      "调高后更透出桌面；仅玻璃模式生效": "Raise to show more of the desktop; applies in glass mode",
      "纸张": "Paper",
      "敬请期待！": "Coming soon",
      "常用颜色": "Preset colours",
      "历史命令": "History",
      "搜索历史命令…": "Search history…",
      "没有匹配的命令": "No matching command",
      "最近": "Recent",
      "常用": "Frequent",
      "选择": "select",
      "填入": "insert",
      "关闭": "close",
      "清屏": "Clear",
      "终端设置": "Terminal settings",
      "暂无历史命令": "No history yet",
      "加载中…": "Loading…",
      "只改文字颜色，背景跟随插件主题": "Text colours only; background follows the plugin theme",
      "当前": "Current",
      "跟随主题": "Follow theme",
      "立即生效": "Applies immediately",
      "行高": "Line height",
      "内边距": "Padding",
      "圆角": "Corner radius",
      "标签栏": "Tab bar",
      "光标样式": "Cursor style",
      "光标闪烁": "Cursor blink",
      "选中即复制": "Copy on select",
      "背景": "Background",
      "跟随材料": "Follow material",
      "不透明": "Solid",
      "方块": "Block",
      "竖线": "Bar",
      "下划线": "Underline",
      "小": "Small",
      "中": "Medium",
      "大": "Large",
      "紧凑": "Compact",
      "标准": "Standard",
      "宽松": "Loose",
      "Git 变更标记": "Git badges",
      "默认搜索范围": "Default search scope",
      "默认搜索内容": "Default search content",
      "包含子文件夹": "Include subfolders",
      "打开搜索时默认查当前文件夹还是子文件夹": "Which scope opens the search by default",
      "文件名更快；文件内容会读取文件正文": "File names are faster; content search reads file bodies",
      "记住上次筛选": "Remember last filters",
      "记住范围、类型和大小，不包括关键词": "Remember scope, type and size, not the query",
      "目录变更数量": "Directory change count",
      "文件夹角标显示内部改动数": "Show the number of changes inside a folder badge",
      "状态栏显示分支": "Show branch in status bar",
      "底部显示当前 Git 分支": "Show the current Git branch at the bottom",
      "显示未跟踪标记": "Show untracked markers",
      "控制未跟踪文件的 U 角标": "Control the U badge for untracked files",
      "搜索设置": "Search settings",
      "正在搜索…": "Searching…",
      "正在搜索文件内容": "Searching file contents",
      "正在子文件夹中查找文件名": "Searching file names in subfolders",
      "正在当前文件夹中查找文件名": "Searching file names in this folder",
      "清除搜索": "Clear search",
      "换个关键词，或试试下面两种搜索": "Try another keyword, or one of these two searches",
      "搜索文件内容": "Search file contents",
      "没有匹配项": "No matches",
      "再试一步": "One more step",
      "扩大搜索范围": "Widen the search",
      "两种方式任选，结果会直接回到左侧。": "Either option returns results to the left.",
      "往下找所有子文件夹里的文件名": "Look for matching file names in subfolders",
      "不再只看文件名，打开文件读一遍": "Read inside files instead of file names only",
      "当前文件夹里没有文件名包含 “{q}” 的文件": "No file names in this folder contain “{q}”",
      "当前文件夹及子文件夹里没有文件名包含 “{q}” 的文件": "No file names in this folder or its subfolders contain “{q}”",
      "当前文件夹里没有文件内容匹配 “{q}”": "No file contents in this folder match “{q}”",
      "当前文件夹及子文件夹里没有文件内容匹配 “{q}”": "No file contents in this folder or its subfolders match “{q}”",
      "没有找到匹配的设置": "No matching setting",
      "试试更短的关键词，例如「动画」": "Try a shorter word, for example “motion”",
      "已保存": "Saved",
      "所有更改已自动保存": "All changes saved automatically",
      "刚刚": "just now",
      "项": "items",
      "包含": "Matching",
      "的设置": "",
      "简洁": "Clean",
      "标准": "Standard",
      "信息密集": "Dense",
      "大图标 · 宽松间距": "Large icons, roomy spacing",
      "适中密度 · 标准图标": "Balanced density, standard icons",
      "紧凑行高 · 更多列": "Tight rows, more columns",
      "宽松": "Roomy",
      "紧凑": "Tight",
      "小": "Small",
      "大": "Large",
      "文件管理器": "File Explorer",
      "启动、语言与切换动画": "Startup, language and motion",
      "选择预设，或逐项微调": "Pick a preset, or tune it yourself",
      "显示方式；密度与图标尺寸由上方预设控制": "View style; density and icon size follow the preset above",
      "宽度与常用目录": "Width and quick places",
      "右侧面板的默认行为": "How the right pane behaves",
      "终端字号与 Git 标记": "Terminal font and Git badges",
      "版本信息与恢复默认": "Version info and reset",
      "恢复默认会清空所有偏好，确定继续？": "Reset clears every preference. Continue?",
      "项 1": "1 item",
      "项 2": "2 items",
      "项 3": "3 items",
      "项 4": "4 items",
      "项 5": "5 items",
      "项 6": "6 items",
      "项 7": "7 items",
      "项 8": "8 items",
      "清空回收站": "Empty Trash",
      "还原所有文件": "Put everything back",
      "清空": "Empty",
      "还原": "Put back",
      "回收站里的文件会被永久删除，无法恢复。": "Everything in the Trash will be deleted for good.",
      "回收站里的文件会回到原来的位置；找不到原位置的会放到主目录。": "Trashed items go back to where they came from; unknown origins go to your home folder.",
      "已清空回收站（{n} 项）": "Trash emptied ({n} items)",
      "清空失败：{reason}": "Could not empty the Trash: {reason}",
      "回收站是空的": "The Trash is empty",
      "已还原 {n} 项": "Put back {n} items",
      "还原失败：{reason}": "Could not put back: {reason}",
      "先选择要还原的条目": "Pick the items to put back first",
      "占全部 {pct}%": "{pct}% of all",
      "显示全部": "Show all",
      "仅显示 {label} · {n} 项": "{label} only · {n} items",
      "共 {n} 项": "{n} items in total",
      "文件夹不支持快速预览": "Folders have no Quick Look preview",
      "这个条目没有可预览的内容": "There is nothing to preview here",
      "旧版 Office 格式在快速预览中无法完整显示。": "Legacy Office formats cannot be fully shown in Quick Look.",
      "剪贴板": "Clipboard",
      "点击清空剪贴板": "Click to clear the clipboard",
      "剪切": "Cut",
      "拷贝": "Copied",
      "{label} · 来自 {path} · 点击清空": "{label} · from {path} · click to clear",
      "搜索": "Search",
      "筛选 {n} 条": "{n} matched",
      "搜索 {n} 条 · {ms}ms": "{n} hits · {ms}ms",
      "搜索失败 · {ms}ms": "Search failed · {ms}ms",
      "聚焦搜索框": "Focus the search box",
      "预览": "Preview",
      "预览选中项": "Quick Look the selection",
      "点击复制分支名": "Click to copy the branch name",
      "已复制分支名 {name}": "Branch {name} copied",
      "在 {repo} 上 · 点击复制分支名": "On {repo} · click to copy the branch name",
      "当前目录的构成": "What this folder holds",
      "当前目录下文件合计大小（不含子目录）": "Total size of the files here (folders excluded)",
      "所在磁盘的可用空间": "Free space on this volume",
      "{n} 项 · {d} 文件夹 / {f} 文件": "{n} items · {d} folders / {f} files",
      "合计 {size}": "{size} total",
      "剩余 {size}": "{size} free",
      "显示详情": "Show info",
      "无法读取详情": "Cannot read the details",
      "已取消收藏": "Removed from favourites",
      "已加入收藏": "Added to favourites",
      "在文件夹上右键即可收藏": "Right-click a folder to pin it",
      "没有找到常用目录": "No well-known folders found",
      "隐藏侧栏": "Hide the sidebar",
      "显示侧栏": "Show the sidebar",
      "侧栏": "Sidebar",
      "终端渲染器加载失败": "The terminal renderer failed to load",
      "插件里的 @xterm/xterm 没有找到，重装插件或刷新后重试": "@xterm/xterm was not found in the plugin; reinstall it or reload and retry",
      "重试": "Retry",
      "隐藏终端": "Hide terminal",
      "双击重命名": "Double-click to rename",
      "在终端打开": "Open in terminal",
      "关闭终端": "Close terminal",
      "在终端中打开当前目录": "Open this folder in a terminal",
      "粘贴": "Paste",
      "在访达中显示当前文件夹": "Reveal this folder in Finder",
      "刷新": "Refresh",
      "没有找到会话输入框": "The conversation composer was not found",
      "当前版本没有工作区服务": "This DSH build has no workspace service",
      "归档失败：{reason}": "Archive failed: {reason}",
      "添加": "Add",
      "添加失败": "Could not add it",
      "调整列宽": "Resize column",
      "拖动调整列宽，双击恢复默认": "Drag to resize, double-click to reset",
      "未知错误": "Unknown error",
      "正在加载…": "Loading…",
      "读取目录超时，请检查路径或连接后重试": "Reading the directory timed out. Check the path or connection and retry.",
      "没有匹配的条目": "Nothing matches",
      "此目录为空": "This folder is empty",
      "类型": "Type",
      "位置": "Location",
      "创建时间": "Created",
      "权限": "Permissions",
      "符号链接": "Symlink",
      "是": "yes",
      "正在读取详情…": "Reading details…",
      "正在打开…": "Opening…",
      "文件过大，未生成预览": "Too large to preview",
      "二进制文件，不支持预览": "Binary file — no preview",
      "此格式不支持内嵌预览": "This format has no inline preview",
      "在新窗口打开": "Open in a new window",
      "仅显示前 {n} 行": "Only the first {n} rows are shown",
      "仅显示前 {n} 段": "Only the first {n} blocks are shown",
      "上一级 (Backspace)": "Up (Backspace)",
      "主目录": "Home",
      "（双击输入路径）": "Double-click to type a path",
      "路径": "Path",
      "筛选当前目录": "Filter this folder",
      "筛选": "Filter",
      "筛选后 {shown} / {total} 个结果": "Filtered {shown} / {total} results",
      "关键词": "Keywords",
      "搜索范围": "Search scope",
      "搜索内容": "Search in",
      "当前文件夹": "Current folder",
      "当前文件夹及子文件夹": "Current folder and subfolders",
      "文件名": "File names",
      "文件内容": "File contents",
      "文档": "Documents",
      "其他": "Other",
      "最小值": "Minimum",
      "最大值": "Maximum",
      "重置": "Reset",
      "请输入": "Enter a value",
      "文件操作": "File actions",
      "文件": "Files",
      "新建文件夹或文件": "New folder or file",
      "新建": "New",
      "复制": "Copy",
      "重命名": "Rename",
      "删除": "Delete",
      "隐藏以点开头的条目": "Hide dotfiles",
      "显示以点开头的条目": "Show dotfiles",
      "隐藏文件": "Hidden files",
      "排序方式": "Sort by",
      "创建日期": "Created",
      "最近访问": "Last opened",
      "由大到小": "Largest first",
      "由小到大": "Smallest first",
      "排序": "Sort",
      "更多操作": "More actions",
      "更多": "More",
      "显示视图": "View mode",
      "隐藏右侧预览": "Hide the right pane",
      "显示右侧预览": "Show the right pane",
      "预览面板": "Preview pane",
      "已截断，仅列出前 2000 项": "Truncated — only the first 2000 entries",
      "处理中…": "Working…",
      "图标视图": "Icons",
      "列表视图": "List",
      "已移动": "Moved",
      "已撤销": "Undone",
      "语言": "Language",
      "自动": "Automatic",
      "界面语言": "Interface language",
      "跟随系统语言": "Follow the system language",
      "中文": "Chinese",
      "英文": "English",
      "确认要将 ": "Add ",
      " 添加为 DSH 工作区？": " as a DSH workspace?",
      "已剪切 {n} 项": "Cut {n} items",
      "已拷贝 {n} 项": "Copied {n} items",
      "已撤销：{label}": "Undone: {label}",
      "撤销失败：{reason}": "Undo failed: {reason}",
      "“{name}”将被移到废纸篓，可以从废纸篓找回。": "“{name}” will move to the Trash; you can restore it from there.",
      "选中的 {n} 项将被移到废纸篓，可以从废纸篓找回。": "The {n} selected items will move to the Trash; you can restore them from there.",
      "删除 {n} 项": "Delete {n} items",
      "移动 {n} 项": "Move {n} items",
      "重命名 {name}": "Rename {name}",
      "撤销 {label}": "Undo {label}",
      "读取文件失败（{status}）": "Could not read the file ({status})",
      "已添加为工作区：{name}": "Added as a workspace: {name}",
      "工作区": "Workspace",
      "切换工作区": "Switch workspace",
      "还没有工作区": "No workspaces yet",
      "把当前文件夹添加为工作区": "Add this folder as a workspace",
      "已切换到工作区：{name}": "Switched to workspace: {name}",
      "工作区：{name}": "Workspace: {name}",
      "已添加到会话：{n} 项": "Added {n} items to the conversation",
      "松手加入当前会话（{n} 项）": "Drop to add {n} items to the conversation",
      "文件作为附件，文件夹作为引用": "Files attach, folders are mentioned",
      "从本机上传": "From this browser",
      "读取失败：{reason}": "Failed to read: {reason}",
      "无法读取详情：{reason}": "Cannot read the details: {reason}",
      "无法预览：{reason}": "Cannot preview: {reason}",
      "{n} 项": "{n} items",
      "已选 {n} 项": "{n} selected",
      "{view} · 按{sort}排序": "{view} · sorted by {sort}",
      "读取失败：": "Failed to read: ",
      "已添加为工作区：": "Added as a workspace: ",
      "同名项已存在": "An entry with that name already exists",
      "没有要处理的项目": "Nothing to work on",
      "目标不是文件夹": "The target is not a folder",
      "不能把文件夹移动到它自己里面": "A folder cannot be moved inside itself",
      "已在目标文件夹": "Already in that folder",
      "文件超过 64 MB": "The file is larger than 64 MB",
      "请求内容过大": "The request body is too large",
      "请求内容无法解析": "The request body could not be parsed",
      "上传": "Upload",
      "上传失败": "Upload failed",
      "上传文件…": "Upload files…",
      "上传文件夹…": "Upload a folder…",
      "把文件上传到这个目录": "Upload files into this folder",
      "已上传 {count} 个文件": function (vars) { return "Uploaded " + vars.count + " files"; },
      "上传完成：{done} 个成功，{failed} 个失败": function (vars) { return "Upload finished: " + vars.done + " succeeded, " + vars.failed + " failed"; },
      "下载": "Download",
      "压缩为ZIP": "Compress to ZIP",
      "解压到此处": "Extract here",
      "压缩失败": "Compression failed",
      "解压失败": "Extraction failed",
      "已生成 {name}": function (vars) { return "Created " + vars.name; },
      "已解压 {count} 个文件": function (vars) { return "Extracted " + vars.count + " files"; },
      "复制相对路径": "Copy relative path",
      "已复制相对路径": "Relative path copied",
      "编辑": "Edit",
      "保存": "Save",
      "未保存": "Unsaved",
      "已保存": "Saved",
      "保存失败": "Save failed",
      "文件已被修改": "File changed on disk",
      "这个文件在打开之后被外部修改了。仍要用当前内容覆盖吗？": "This file changed on disk while it was open. Overwrite it with your edits?",
      "覆盖保存": "Overwrite",
      "已修改": "Modified",
      "已暂存": "Staged",
      "已删除": "Deleted",

      "永久删除": "Delete permanently",
      "“{name}”将被永久删除，无法恢复。": "“{name}” will be deleted permanently. This cannot be undone.",
      "选中的 {n} 项将被永久删除，无法恢复。": "The {n} selected items will be deleted permanently. This cannot be undone.",
      "已删除 {n} 项": "Deleted {n} items",
      "已重命名": "Renamed",
      "未跟踪": "Untracked",
      "合并冲突": "Merge conflict",
      "此文件夹内有改动": "Changes inside this folder",
      "已移到废纸篓": "Moved to Trash",
};

    /** Resolved language for the current render ("zh" or "en"). */
    var currentLang = "zh";

    /**
     * Turn a language preference into a concrete language.
     * @param {string} pref - "auto", "zh" or "en"
     * @returns {string} "zh" or "en"
     */
    function resolveLang(pref) {
      if (pref === "zh" || pref === "en") return pref;
      try {
        var tag = (typeof navigator !== "undefined" && navigator.language) || "zh";
        return /^zh/i.test(tag) ? "zh" : "en";
      } catch (error) {
        return "zh";
      }
    }

    /**
     * Read the stored language preference, tolerating unavailable storage.
     * @returns {string} "auto", "zh" or "en"
     */
    function readStoredLang() {
      try {
        var stored = window.localStorage ? window.localStorage.getItem(LANG_KEY) : null;
        return LANGUAGES.some(function (item) { return item.id === stored; }) ? stored : "auto";
      } catch (error) {
        return "auto";
      }
    }

    /**
     * Persist the language preference.
     * @param {string} pref - "auto", "zh" or "en"
     */
    function storeLang(pref) {
      try {
        if (window.localStorage) window.localStorage.setItem(LANG_KEY, pref);
      } catch (error) {
        // Storage can be unavailable; the in-memory value still applies.
      }
    }

    /**
     * Translate a fixed string into the current language.
     * @param {string} text - Chinese source text
     * @returns {string} localised text
     */
    function t(text) {
      if (currentLang !== "en") return text;
      return Object.prototype.hasOwnProperty.call(EN, text) ? EN[text] : text;
    }

    /**
     * Translate a template and fill in its placeholders.
     * @param {string} template - Chinese source template with {name} holes
     * @param {object} values - hole values
     * @returns {string} localised text
     */
    function tf(template, values) {
      var text = t(template);
      return text.replace(/\{([a-zA-Z0-9_]+)\}/g, function (match, key) {
        return values && Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match;
      });
    }

    /** localStorage key holding the folder-transition animation settings. */
    var ANIM_KEY = "dsh-file-explorer:anim";

    /** The folder-transition effects offered in 选项. */
    var NAV_EFFECTS = [
      { id: "fade", label: "淡入" },
      { id: "slide", label: "滑动" },
      { id: "zoom", label: "缩放" },
      { id: "rise", label: "上浮" },
      { id: "bounce", label: "回弹" },
      { id: "flip", label: "3D翻书" },
      { id: "flip2d", label: "2D翻书" },
    ];

    /** Default animation settings. */
    var ANIM_DEFAULT = { enabled: false, effect: "fade" };

    /** Settings read once at module load, so both panels agree. */
    var storedAnim = null;

    /** Language preference read once at module load. */
    var storedLang = null;

    /** localStorage key holding the hidden-file switch. */
    var HIDDEN_KEY = "dsh-file-explorer:hidden";

    /** localStorage key holding the right pane's visibility and mode. */
    var PANE_KEY = "dsh-file-explorer:pane";

    /** localStorage key holding the settings-centre preferences. */
    var PREFS_KEY = "dsh-file-explorer:prefs";
    var SEARCH_FILTERS_KEY = "dsh-file-explorer:search-filters";
    /** localStorage key holding the folder last browsed. */
    var LASTPATH_KEY = "dsh-file-explorer:lastpath";

    /** Release notes shown on 版本更新; newest first. */
    var VERSION_HISTORY = [
      /* Keep each version to at most three notes; merge related entries into one row. */
      { version: "1.4.11", date: "2026-12-31", summary: "DSH 0.4 兼容 · 越界预览引导 · 插件概述", notes: [
        { kind: "new", text: "适配 DSH 0.4 工作区目录与归档接口，远端菜单不再显示本机打开项，新增兼容版本范围" },
        { kind: "fix", text: "修复越界预览不显示访问范围引导；右侧预览与 Quick Look 均接入，开启增强后自动重试" },
        { kind: "new", text: "插件概述改用纯 Markdown 文档，补齐 0.4 兼容与预览引导回归测试" },
      ] },
      { version: "1.4.10", date: "2026-12-23", summary: "ZIP 压缩解压修复", notes: [
        { kind: "fix", text: "修复「解压到…」落到上一级目录；解压恢复空文件夹，不支持的压缩方式与加密 ZIP 明确报错" },
        { kind: "fix", text: "「添加到压缩文件」支持用不存在的路径新建 ZIP；添加到已有压缩包时保留原成员" },
        { kind: "fix", text: "修复超过 256 MB 或 5000 条时无提示生成残缺 ZIP，以及 5000 条边界被误判截断" },
      ] },
      { version: "1.4.9", date: "2026-12-18", summary: "文件访问范围 · 默认 / 增强", notes: [
        { kind: "new", text: "打开位置默认主目录，重排为主目录 / 工作区 / 上次目录；修复选择工作区仍进入主目录" },
        { kind: "new", text: "插件启动设置新增默认 / 增强访问范围与越界引导；增强确认需勾选风险说明，确认后立即生效" },
        { kind: "fix", text: "修复隐藏扩展名、恢复上次视图、左右面板与启动开关、提示遮挡及路径误判；隐藏 Windows desktop.ini" },
      ] },
      { version: "1.4.8", date: "2026-12-17", summary: "终端多标签 · 浏览预览 · 性能与稳定性", notes: [
        { kind: "new", text: "终端多标签：标签可横滚并显示左右箭头，支持滚轮切换、同名自动编号 2/3/4，返回后保持输入焦点" },
        { kind: "new", text: "浏览与预览：文件名优先 4 列列表、搜索空态引导、图标两行标题、文件夹图集封面、旧版 .xls/.doc 预览" },
        { kind: "fix", text: "修复终端换行/选区/输入、旧会话被关、历史乱码；返回不再重复加载，隐藏时停轮询，优化玻璃圆角与对比度" },
      ] },
      { version: "1.4.7", date: "2026-12-15", summary: "窗口玻璃 · 文字风格 · 自定义背景", notes: [
        { kind: "new", text: "玻璃质感升级：macOS 整窗透底与 0–100% 背景透明度、8 款玻璃背景、自定义背景图片（5 条近期、去重、适配模式）；菜单 / 设置 / 弹层 / 终端统一玻璃材质" },
        { kind: "new", text: "文字风格：跟随 DSH / 墨蓝 / 纯墨 / 暖灰 / 海盐青 / 藕荷紫，普通与玻璃模式同步，深色主题自动配对；设置页图标与选中态重做，状态栏和文件名跟随菜单风格" },
        { kind: "fix", text: "修复拖文件到会话重复添加附件；文档预览变量冲突；统一背景图片选择器、设置内控件的玻璃样式" },
      ] },
      { version: "1.4.6", date: "2026-12-14", summary: "DSH 版本显示 · 搜索与 Git 设置 · 大文件与面板切换修复", notes: [
        { kind: "new", text: "关于、版本更新和状态栏显示 DSH 版本；搜索与 Git 设置补齐默认范围 / 内容、记住筛选、目录角标、分支和未跟踪标记" },
        { kind: "fix", text: "修复大文件读取、DOCX/PDF 添加到会话、Quick Look / 右侧预览、文件夹引用和搜索结果右键菜单" },
        { kind: "fix", text: "面板切换复用列表并跳过同路径重复加载和入场动画；补齐侧栏玻璃与悬浮底色" },
      ] },
      { version: "1.4.5", date: "2026-12-10", summary: "终端美化 · 历史命令面板 · 显示与排序", notes: [
        { kind: "new", text: "终端美化与历史命令面板：15 套配色、字号 / 行高 / 光标 / 标签栏、历史命令搜索；修复 canvas 中文对齐" },
        { kind: "new", text: "显示与排序：显示扩展名、创建时间 / 最近访问列与详情，排序支持字段与方向；动画新增 3D / 2D 翻书" },
        { kind: "fix", text: "修复全屏终端切换窗口后退出全屏、列表与表头错位、玻璃选中态与搜索框等细节" },
      ] },
      { version: "1.4.4", date: "2026-12-09", summary: "材料质感（玻璃）· 取色器重做 · 细节修复", notes: [
        { kind: "new", text: "材料质感（玻璃）：8 款材料背景 + 悬浮玻璃卡片与统一 6px 网格，终端 / 弹层 / 设置中心全部接入" },
        { kind: "new", text: "强调色取色器重做：常用色卡 + 饱和度明度板 + 色相条 + HEX + 最近使用" },
        { kind: "fix", text: "修复图标与分类视图留白、侧栏右键菜单、版本卡遮挡及设置中心白底卡片等细节" },
      ] },
      { version: "1.4.3", date: "2026-12-06", summary: "Windows 回收站专项修复：路径截断 / desktop.ini / 详情名称", notes: [
        { kind: "fix", text: "修复回收站原路径截断、desktop.ini 误列，详情显示原文件名与原位置" },
        { kind: "new", text: "大目录性能：$I 限流解析、条目并发 stat、按目录缓存；列表 / 分类 / 图标全部虚拟滚动" },
      ] },
      { version: "1.4.2", date: "2026-12-06", summary: "Windows 回收站按虚拟目录列出 · 详情显示原位置", notes: [
        { kind: "fix", text: "回收站不再显示 SID 目录，改为合并各盘的真实条目，数量与系统一致" },
        { kind: "new", text: "回收站详情窗口显示原位置与删除时间" },
        { kind: "fix", text: "还原 / 清空回收站覆盖所有盘的回收站分区" },
      ] },
      { version: "1.4.1", date: "2026-12-06", summary: "远程访问可删除文件 · 修复远程仍显示在访达", notes: [
        { kind: "new", text: "远程访问新增永久删除（工具栏与右键菜单，带二次确认）" },
        { kind: "fix", text: "远程访问不再显示「在访达中显示」等桌面专属操作" },
      ] },
      { version: "1.4.0", date: "2026-12-06", summary: "设置中心重做 · 关于页与回收站修复", notes: [
        { kind: "new", text: "设置中心重做：分组导航、搜索、布局预设与自动保存" },
        { kind: "new", text: "版本更新页：检查更新、一键安装与版本历史" },
        { kind: "fix", text: "修复 Windows 回收站无法读取、小屏设置窗口挤压" },
      ] },
      { version: "1.3.2", date: "2026-12-04", summary: "设置中心重做 · 检查更新与一键安装", notes: [
        { kind: "new", text: "设置中心重做：分组导航、搜索、预设与自动保存" },
        { kind: "new", text: "检查更新：设置内检测并一键安装新版本" },
        { kind: "fix", text: "修复小屏下「常用位置」标签换行" },
      ] },
      { version: "1.3.1", date: "2026-12-03", summary: "终端保活与分类筛选", notes: [
        { kind: "new", text: "终端会话跨面板保活，切换面板不再重建" },
        { kind: "new", text: "分类视图支持按类型筛选" },
      ] },
      { version: "1.2.3", date: "2026-12-02", summary: "内置 PTY 与终端空白修复", notes: [
        { kind: "new", text: "内置 PTY，终端开箱可用" },
        { kind: "fix", text: "修复 Windows 下终端空白" },
      ] },
      { version: "1.2.1", date: "2026-11-30", summary: "面板内终端与标签", notes: [
        { kind: "new", text: "面板底部新增终端与多标签" },
      ] },
    ];

    /** Defaults for the preferences the settings centre exposes. */
    /** Theme presets: layout + surface family; glass settings belong only to the glass preset. */
    var THEME_STYLE_DEFS = {
      default: { id: "default", layout: "classic", material: "flat", glassSettings: false },
      glass: { id: "glass", layout: "classic", material: "glass", glassSettings: true },
    };
    var THEME_STYLE_IDS = ["default", "glass"];
    function themeStyleOf(value) { return THEME_STYLE_DEFS[value] ? value : "default"; }
    function themeStyleDefOf(prefs) { return THEME_STYLE_DEFS[themeStyleOf(prefs && prefs.themeStyle)]; }
    function glassOn(prefs) { return themeStyleDefOf(prefs).material === "glass"; }

    var FONT_STYLE_IDS = ["auto", "ink", "mono", "warm", "sea", "plum"];
    function fontStyleOf(value) {
      return FONT_STYLE_IDS.indexOf(value) === -1 ? "auto" : value;
    }

    var PREFS_DEFAULT = {
      density: "standard",      // comfortable | standard | compact
      iconSize: "standard",     // small | standard | large
      theme: "auto",            // auto | light | dark (color mode)
      themeStyle: "default",   // default | glass; glass settings only belong to glass
      glass: "off",            // legacy mirror of themeStyle ('glass' only for glass)
      accent: "",               // "" follows DSH, otherwise #rrggbb
      hideExtensions: false,    // hide the .md / .xlsx suffix in file names (off by default)
      placesHide: [],           // shortcut ids hidden from the sidebar
      terminalFont: 12,
      termTextTheme: "auto",    // auto | night | adventuretime | afterglow | ... (16 ANSI text palettes)
      termLineHeight: "standard", // compact | standard | loose
      termTabs: true,
      termCursor: "block",        // block | bar | underline
      termCopyOnSelect: false,
      autoCheck: false,
      startLocation: "home",    // home | workspace | last
      accessMode: "default",   // default = $HOME + DSH workspaces | enhanced = all OS-accessible directories
      restoreView: true,        // keep the icon/list mode
      startSideOpen: true,      // startup: show the left shortcut sidebar
      startPaneOpen: false,    // startup: show the preview / properties pane
      autoOpen: false,          // open the panel when DSH starts
      searchScope: "current",   // current | deep
      searchContent: "name",    // name | content
      rememberSearchFilters: false,
      gitBadge: true,
      gitDirCounts: true,
      gitBranch: true,
      gitUntracked: true,
      pointPreview: true,
      glass: "off",            // off | soft | strong — visual only
      glassTransparency: 50,   // percent; higher reveals more of the macOS window material
      glassImageId: "",        // IndexedDB key for the custom glass background image
      glassImageFit: "fill",    // fill | fit | stretch | center | tile
      fontStyle: "auto",         // auto | ink | mono | warm | sea | plum
      fontStyleUser: false,      // remember an explicit font-style choice
      glassWall: "warm",        // built-in wallpaper preset for the material skin
    };

    /**
     * Read the settings preferences, merged over the defaults.
     * @returns {object} preferences
     */
    function readPrefs() {
      var stored = readStoredJson(PREFS_KEY, null);
      var out = {};
      Object.keys(PREFS_DEFAULT).forEach(function (key) { out[key] = PREFS_DEFAULT[key]; });
      if (stored && typeof stored === "object") {
        Object.keys(PREFS_DEFAULT).forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(stored, key)) return;
          if (Array.isArray(PREFS_DEFAULT[key])) { if (Array.isArray(stored[key])) out[key] = stored[key]; return; }
          if (typeof stored[key] === typeof PREFS_DEFAULT[key]) out[key] = stored[key];
        });
      }
      if (out.glass === "soft" || out.glass === "strong") out.glass = "glass";
      if (out.glass === "paper") out.glass = "off";
      var storedThemeStyle = stored && typeof stored.themeStyle === "string" ? stored.themeStyle : "";
      out.themeStyle = THEME_STYLE_DEFS[storedThemeStyle] ? storedThemeStyle : (out.glass === "glass" ? "glass" : "default");
      out.glass = out.themeStyle === "glass" ? "glass" : "off";
      if (["mist", "mint", "sakura", "dusk", "yuhe", "qingyao", "jiangfei", "yunjian", "miwan", "chunzhuo", "plain"].indexOf(out.glassWall) !== -1) out.glassWall = "warm";
      if (stored && stored.fontStyleUser !== true && stored.fontStyle === "ink") out.fontStyle = "auto";
      out.fontStyle = fontStyleOf(out.fontStyle);
      if (out.accessMode !== "enhanced") out.accessMode = "default";
      // Migrate the earlier inverse-named preference: showExtensions:false = hide.
      if (stored && typeof stored.hideExtensions !== "boolean" && typeof stored.showExtensions === "boolean") out.hideExtensions = stored.showExtensions === false;
      // Migrate older installs that only saved the live sidebar/pane state.
      if (!stored || typeof stored.startSideOpen !== "boolean") out.startSideOpen = (readStoredJson(SIDEBAR_KEY, null) || {}).open !== false;
      if (!stored || typeof stored.startPaneOpen !== "boolean") out.startPaneOpen = readStoredPane().visible === true;
      return out;
    }

    /** Initial search filters, honoring saved filters only when the user remembered them. */
    function initialSearchFilters() {
      var prefs = readPrefs();
      var saved = prefs.rememberSearchFilters === true ? readStoredJson(SEARCH_FILTERS_KEY, null) : null;
      var validTypes = ["all", "folder", "image", "video", "audio", "archive", "doc", "other"];
      var validUnits = ["KB", "MB", "GB"];
      return {
        deep: saved && typeof saved.deep === "boolean" ? saved.deep : prefs.searchScope === "deep",
        mode: saved && (saved.mode === "name" || saved.mode === "content") ? saved.mode : prefs.searchContent === "content" ? "content" : "name",
        type: saved && validTypes.indexOf(saved.type) !== -1 ? saved.type : "all",
        min: saved && typeof saved.min === "number" ? saved.min : null,
        max: saved && typeof saved.max === "number" ? saved.max : null,
        unit: saved && validUnits.indexOf(saved.unit) !== -1 ? saved.unit : "MB",
      };
    }


    /**
     * Merge one patch into the preferences and persist the result.
     * @param {object} patch - changed keys
     * @returns {object} the merged preferences
     */
    function writePrefs(patch) {
      var next = readPrefs();
      Object.keys(patch || {}).forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(PREFS_DEFAULT, key)) next[key] = patch[key];
      });
      if (patch && Object.prototype.hasOwnProperty.call(patch, "themeStyle")) {
        next.themeStyle = themeStyleOf(next.themeStyle);
        next.glass = next.themeStyle === "glass" ? "glass" : "off";
      }
      storeJson(PREFS_KEY, next);
      return next;
    }

    /**
     * Read the remembered hidden-file switch.
     * @returns {boolean} true when dotfiles are shown
     */
    function readStoredHidden() {
      try {
        return window.localStorage ? window.localStorage.getItem(HIDDEN_KEY) === "1" : false;
      } catch (error) {
        return false;
      }
    }

    /**
     * Remember the hidden-file switch.
     * @param {boolean} shown - whether dotfiles are shown
     */
    function storeHidden(shown) {
      try {
        if (window.localStorage) window.localStorage.setItem(HIDDEN_KEY, shown ? "1" : "0");
      } catch (error) {
        // Storage can be unavailable; the in-memory value still applies.
      }
    }

    /**
     * Read the remembered right-pane state.
     * @returns {object} { visible, mode }
     */
    function readStoredPane() {
      try {
        var raw = window.localStorage ? window.localStorage.getItem(PANE_KEY) : null;
        var stored = raw ? JSON.parse(raw) : null;
        if (stored && typeof stored === "object") {
          return {
            visible: stored.visible !== false && stored.visible !== undefined,
            mode: stored.mode === "info" ? "info" : "preview",
          };
        }
      } catch (error) {
        // Corrupt or unavailable storage falls back to the defaults.
      }
      return { visible: false, mode: "preview" };
    }

    /**
     * Remember the right-pane state.
     * @param {boolean} visible - whether the pane is open
     * @param {string} mode - "preview" or "info"
     */
    function storePane(visible, mode) {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(PANE_KEY, JSON.stringify({ visible: !!visible, mode: mode === "info" ? "info" : "preview" }));
        }
      } catch (error) {
        // Storage can be unavailable; the in-memory value still applies.
      }
    }

    /**
     * Read the remembered animation settings, tolerating unavailable storage.
     * @returns {object} { enabled, effect }
     */
    function readStoredAnim() {
      try {
        var raw = window.localStorage ? window.localStorage.getItem(ANIM_KEY) : null;
        var stored = raw ? JSON.parse(raw) : null;
        if (stored && typeof stored === "object") {
          var effect = NAV_EFFECTS.some(function (item) { return item.id === stored.effect; })
            ? stored.effect
            : ANIM_DEFAULT.effect;
          return { enabled: stored.enabled === true, effect: effect };
        }
      } catch (error) {
        // Corrupt or unavailable storage falls back to the defaults.
      }
      return { enabled: ANIM_DEFAULT.enabled, effect: ANIM_DEFAULT.effect };
    }

    /**
     * Persist the animation settings.
     * @param {object} anim - { enabled, effect }
     */
    function storeAnim(anim) {
      try {
        if (window.localStorage) window.localStorage.setItem(ANIM_KEY, JSON.stringify(anim));
      } catch (error) {
        // Storage can be unavailable; the in-memory value still applies.
      }
    }

    /**
     * Read the remembered view mode, tolerating unavailable storage.
     * @returns {string|null} a valid mode, or null
     */
    function readStoredView() {
      try {
        var stored = window.localStorage ? window.localStorage.getItem(VIEW_KEY) : null;
        return VIEW_MODES.indexOf(stored) === -1 ? null : stored;
      } catch (error) {
        return null;
      }
    }

    /**
     * Persist the view mode for the next session.
     * @param {string} view - one of VIEW_MODES
     */
    /**
     * Read the remembered grouped-view style.
     * @returns {string} one of GROUP_STYLES, defaults to "card"
     */
    function readStoredGroupStyle() {
      try {
        var stored = window.localStorage ? window.localStorage.getItem(GROUP_KEY) : null;
        return GROUP_STYLES.some(function (option) { return option.id === stored; }) ? stored : "card";
      } catch (error) {
        return "card";
      }
    }

    /**
     * Remember the grouped-view style.
     * @param {string} style - one of GROUP_STYLES
     * @returns {void}
     */
    function storeGroupStyle(style) {
      try {
        if (window.localStorage) window.localStorage.setItem(GROUP_KEY, style);
      } catch (error) { /* private mode without storage: the session still works */ }
    }

    function storeView(view) {
      try {
        if (window.localStorage) window.localStorage.setItem(VIEW_KEY, view);
      } catch (error) {
        // Storage can be unavailable; the in-memory value still applies.
      }
    }

    /** Read the remembered sort pair, tolerating missing or invalid storage. */
    function readStoredSort() {
      try {
        var raw = window.localStorage ? window.localStorage.getItem(SORT_KEY) : null;
        var stored = raw ? JSON.parse(raw) : null;
        if (stored && SORT_FIELDS.indexOf(stored.sort) !== -1 && (stored.sortDir === "asc" || stored.sortDir === "desc")) {
          return { sort: stored.sort, sortDir: stored.sortDir };
        }
      } catch (error) { /* fall back to the defaults */ }
      return null;
    }

    /** Remember the current sort field and direction. */
    function storeSort(sort, sortDir) {
      try {
        if (window.localStorage) window.localStorage.setItem(SORT_KEY, JSON.stringify({ sort: sort, sortDir: sortDir }));
      } catch (error) { /* private mode without storage: the session still works */ }
    }



    var CSS = `
.dfx-root {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--dsw-alias-bg-layer-1, #fff);
  color: var(--dsw-alias-label-primary, #1b1b1b);
  font-size: 13px;
  line-height: 1.45;
  --dfx-brand: var(--dsw-alias-bg-brand, #3b6cf6);
  --dfx-col-name: 1fr;
  --dfx-col-type: 104px;
  --dfx-col-size: 92px;
  --dfx-col-mtime: 148px;
  --dfx-col-birthtime: 148px;
  --dfx-col-atime: 148px;
}
.dfx-bar {
  display: flex; align-items: center; gap: 8px; padding: 10px 14px 8px; flex: 0 0 auto;
  box-shadow: inset 0 -1px 0 var(--dfx-rule, rgba(127, 127, 127, .13));
}
.dfx-bar-actions { display: flex; align-items: center; gap: 2px; flex: 0 0 auto; }
.dfx-navbtn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px;
  background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c);
  cursor: pointer; flex: 0 0 auto;
}
.dfx-navbtn > span { display: inline-flex; align-items: center; justify-content: center; }
.dfx-navbtn svg { width: 16px; height: 16px; }
.dfx-navbtn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .06)); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-navbtn:disabled { opacity: .35; cursor: default; }
.dfx-crumbs {
  display: flex; align-items: center; gap: 1px; flex: 1 1 auto; min-width: 0; overflow: hidden;
  height: 28px; padding: 0 6px; border-radius: 8px;
  background: rgba(127, 127, 127, .04);
  transition: background-color 120ms ease, box-shadow 120ms ease;
}
.dfx-crumbs:hover { background: rgba(127, 127, 127, .07); }
.dfx-crumbs--edit, .dfx-crumbs--edit:hover {
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: inset 0 0 0 1.5px var(--dsw-alias-border-brand, #3b6cf6);
}
.dfx-address {
  flex: 1 1 auto; min-width: 0; height: 22px; padding: 0 3px; border: 0; outline: none;
  background: transparent; color: var(--dsw-alias-label-primary, #1b1b1b);
  font: inherit; font-size: 12px; letter-spacing: .01em;
}
.dfx-crumb {
  flex: 0 0 auto; max-width: 180px; padding: 3px 7px; border: 0; border-radius: 7px;
  background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c);
  font: inherit; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;
}
.dfx-crumb:hover { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .06)); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-crumb--last { cursor: default; }
.dfx-crumb--last:hover { background: transparent; }
.dfx-sep { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #9a9a9a); display: inline-flex; }
.dfx-search {
  display: flex; align-items: center; gap: 6px; flex: 0 1 260px; min-width: 140px; height: 28px; padding: 0 9px; box-sizing: border-box;
  border-radius: 8px; border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
  background: var(--dsw-alias-bg-layer-2, #fafafa); color: var(--dsw-alias-label-secondary, #5c5c5c);
}
.dfx-search input { flex: 1 1 auto; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 12px; position: relative; top: 0.5px; }
.dfx-search input::-webkit-search-cancel-button { display: none; }
.dfx-dropzone {
  position: absolute; left: 14px; right: 14px; bottom: 40px; z-index: 40;
  display: flex; align-items: center; gap: 8px;
  padding: 10px 12px;
  border: 1px dashed var(--dfx-brand, #3b6cf6); border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  color: var(--dsw-alias-label-secondary, #5c5c5c); font-size: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, .14), 0 0 0 1px rgba(127, 127, 127, .06);
  transition: background-color 120ms ease, border-color 120ms ease;
}
.dfx-dropzone-icon { display: inline-flex; color: var(--dfx-brand, #3b6cf6); }
.dfx-dropzone-text { color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 500; }
.dfx-dropzone-hint { margin-left: auto; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-dropzone--hot {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 12%, var(--dsw-alias-bg-layer-1, #fff));
  border-style: solid;
}
.dfx-root.dfx-form-mobile .dfx-tool-label { display: none; }
.dfx-root.dfx-form-mobile .dfx-foot { gap: 5px; }
.dfx-root.dfx-form-mobile .dfx-side { max-width: 190px; }
.dfx-tool--ws { gap: 6px; max-width: 190px; }
.dfx-ws-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 130px; }
.dfx-toolbar {
  display: flex; align-items: center; gap: 2px; padding: 7px 14px; flex: 0 0 auto;
  box-shadow: inset 0 -1px 0 var(--dfx-rule, rgba(127, 127, 127, .13));
}
.dfx-tool {
  display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px;
  border: 0; border-radius: 7px; background: transparent; font: inherit; font-size: 12px;
  color: var(--dsw-alias-label-secondary, #5c5c5c); cursor: pointer; white-space: nowrap;
}
.dfx-tool:hover:not(:disabled) { background: rgba(127, 127, 127, .13); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-tool:disabled { opacity: .38; cursor: default; }
.dfx-tool--open { background: rgba(127, 127, 127, .16); color: var(--dsw-alias-label-primary, #1b1b1b); }

/* ── frosted glass over built-in wallpapers (floating cards) ───────── */
.dfx-root.dfx-glass-strong {
  --dfx-glass-blur: 80px;
  --dfx-glass-tint: 6%;
  --dfx-glass-pane: 12%;
  --dfx-glass-menu: 20%;
  --dfx-glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, .62), rgba(255, 255, 255, .16) 42%, rgba(255, 255, 255, 0) 86%);
  --dfx-glass-edge: rgba(255, 255, 255, .85);
  --dfx-glass-hair: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
  --dfx-glass-noise: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncA type='linear' slope='0.05'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
  padding: 8px;
}
/* wallpapers */
/* 玻璃暖色代表：暖阳 */
.dfx-root.dfx-wall-warm {
  --dfx-wall-bg:
    radial-gradient(760px 620px at 52% 58%, rgba(248, 196, 148, .74), transparent 66%),
    radial-gradient(640px 470px at 12% 7%, rgba(246, 190, 128, .82), transparent 62%),
    radial-gradient(680px 520px at 90% 4%, rgba(240, 152, 180, .72), transparent 64%),
    radial-gradient(700px 560px at 80% 94%, rgba(196, 164, 240, .68), transparent 62%),
    radial-gradient(560px 440px at 6% 90%, rgba(250, 220, 168, .74), transparent 64%),
    linear-gradient(160deg,
      color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 94%, #f7f0e6),
      color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 74%, #cbbca8));
  background: var(--dfx-wall-bg);
}

/* 静光：只作为玻璃背景的一张贴图，复用预烘焙模糊底图，不改变任何布局。 */
.dfx-root.dfx-wall-still {
  --dfx-wall-bg: linear-gradient(118deg, rgba(19,35,68,.39), rgba(219,214,243,.06) 49%, rgba(255,222,180,.18) 100%), url("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAGsAvgDASIAAhEBAxEB/8QAGwAAAwEBAQEBAAAAAAAAAAAAAQIDBAAFBgf/xAAgEAEBAQADAQEBAQEBAQAAAAAAAQIDERITYQQxIUEU/8QAGQEAAwEBAQAAAAAAAAAAAAAAAAECAwQF/8QAGxEBAQEBAQEBAQAAAAAAAAAAAAERAhIDEyH/2gAMAwEAAhEDEQA/APhIaFNHqvN00NCw0I9FzhSeh07oXAwFwga5znAaFcIGVroeFh4CPlXKeVcwwfKkJFJCMYpCyHkTVQ+Vcp5iuYzrXlTK2UsxbLLptyrlfCOVsMOnRy08bXx1j42rjrl7jq4rbx1ozWTjrRmuTqOrmqW/8Q5FbUeSlzP6nusPP/68r+j/ANerz/8Ary/6P/XofF5n3eVzvP5f9ejzxg5J/wBep8nk/Vl1CdK6n/S9OhgWQ0hpk8yitOSzJpk8wpMItayJeR8rTjN806fln8h5avmHzOdFeWW5LctV4yXC50zvLNch0vcEuVys7Euh6P5DoEXoeh6HpNXC9D0PQ9JXKV3RundFipQF3Tuk2LnTnC5Ni50Dh6d0WK0vQdH6Do4VpLC9KWB0qM6n07o/QdKQEh5HSGkR005GQ8gSHkZV08h0WxToLExSOolqNFiestOay7jNqJ2NGsp3LfmuXqIWF6WuS+Wms7Eug6V8h5Gjyl0HSvkLkaeJdO6P5DyNGE6d0fy7oAnQ9G6d0DL043ThpYUYPQ9AtdDQJDQYNEXQSxWu6Aziw9K4XDC0HOceF6c5w9Fg10h5CyKZgPTZVzCZiuYFHzFMwuYpmEYyHkCQ8iaqGzFcwmYrmM615PmK5hMxXMZVryplXKeVMsum/NXw04rLlfFc/cb8dNmKvnTJir5rm65dPPS/aW6btPdRIfVZOZ5vPP8AXp8rzuef67fk8/7PL55/rByR6XNli5M/9el868v6Rj1kPK9w6Yb658TzhTOFM4Wzxota8xLPGpONbPGpONla2kQnGacbROM840XppOWb5heNr+bvmn0rww3jT1xvQvGnriVO0dcPP1xp3DdrjS1xtuemHXLHch5aNYLcNJWNiHkelPDvI04n07pTy7ySk+g6UsDoFpOndG6d0eD0Ueh6d0m8qnQdO6N07pPlc7L07o3Tuhh+iWB0fp3R4nU+ndH6d0AXo0g9DIitOXSGkdIaRnW3Nd07o3Q9IapXJLlewlycqbGe5TuGm5LctZ0x65ZbgPDT4Dwr0jwzeHeGn5uvGPZ+GS4LcNd4yXBzorwy3JfLTcEuFTpneUPLvK3kPJ6WJeXeVfLvI08S8uV8uGjGfoejdD01c+lkNB6d0Brhd0PRYeuc7p3QwenALhg9FcPQ9HhaHQyD0MhYcrpFMwJDyJrSGzFcwsiuYlUNmKZhcxWQlukUkCQ8iacHMVzC5imYitIfMUyTMUyyrWKZUynFIzrWVTK2ajlXLPqNea0Yq+azZq2a5+uW/PS8pdf4Erqzxpaz8sYeaPQ5IycuW/zcn1mvM5cse8PT5MMu+N3cdPP+nLFeMZxtPzGcbb0x8I541c8aueNTOEXppzynnCkwpMHmUWtZE5g0wpMmmUWricwPhWZN5Z2tJGe8ZNcbZ4LeMvR3l5+uJHfG9LXGhvia89sO+Hna407xt+uJO8Tadue8MVwHhrvGW8a/SfDL4Dy03BLg5SsZ7kLFrktyuIqPTulLkOls6n07o/TugNJ0PRundFhyl6d0fp3RYrSdO6U8u8kep9O6U8h5JUpOh6N0PSLFyhIaR0hukWNuaHQ9D05njSdF6Cw7uhh6ncl8q9O6MkvDvC3kfJXpU5Q8O+bR5d4R6aThlvGTWGu4JcKnSbwx3Cdw2XBLhpOmPXDL4Dy0XAXC/TO8M/l3la4C5PS8o+XK+XHpYxdD0boenQ4y9D0boegCdO6U8u8gE6d0fp3RkTp3RundAidD0boegZZDSGkNMpqoEikjpk8ia0gyKZgZh5E1pD5ikhMqRNUaQ8hYpE1UNmHzCxSIq4bKmSRSIrSHh4SHjOtIpFMpRSIrSVbNWzWfNVzWXUa81eUbU5TdsrGml0z7y0VLUVyz6/rHvCGsNuspaw6eenN1yyfMZhfw7y09MvKUwpMnmR6GjCzI9H6d0WqwvRuh6GQjjpDyBIpmM+mkdMj4PIaZZWtJGe8aeuJt8FvGJ0V415+uL8SvE9G8RLxNJ9Gd+bzrxEvE9G8SeuJpPozvzedrjS1h6GuNDfG157Y9cMOsEuWrWEtZb81h1yz3IeVrkvlpKzsS8h0r5d5PU+U/LvKnkZkaMT8j5VmDTBaqRHy7wvMG+adVIzeXeWn5heMtPGby7yvcFuCOJdO6U8l6LFToHCBeVe3OcBeT9i5zk3lc7N0MgQ0Z3ltz0PQ9BDM7G0pfJblXp3SV5rPcEuGq5C4VOk3hkuC3DXcEuFTtF+bLcFuGq4JcLnbO8M1y5e4cv0jw8voZBkNI7NedgTI+TzJpktV5T8j5VmR8lo8o+Q8r+A8npeUfIeVvIeT1PlLyMyp5NMlpzlOZPMnmTTKb0uckmTzJpk3Ra0nJZDx3QkeGh4SGlI1IpEpVM1NVFIpEpVIirikUiUp5UVcUh4nKeVFaRSHlTlNKirisqkqEp5pFi5V5o80zzRppFi5VuyWl9B6EhWupLDdguIpOg6OC5UWB0PQu6NOB07o3TuhowOh6Hoehox0h8hIaRFq5D5UkLmKZY9NuR6d5NIaRla0kSuAvGv07yXo/LLeNLXG23KesrnTPrhg3xs28PR3lm5Mujjpz98PP3hDWW3kyz7y6uenL3yy3JbFtQljaVjYn5HyfoZk9LCTJphSZUzgr0c5SnGeca+eNXPEi9LnDNOL8POJqzxKTh/E3tf5sPyC8X49D4/jrw/hexeHmXi/E9cb09cKW+H8Ods7y824TuW7fEhrDSVnf4y2Fq2sp2NJEaQDWFPC9O7HsAK8qnZ5TSp9jKzvLbntWU0TlPGPXLo47UhpC5PGHUdfF13TvJ5B6ZWtpErktwv0FyXo7yz3BLhpuS3K50i8Mtw5ouXK9o8PBkNIMhpHpa8icjMnmXSKSJ1U5CZHyeZN5L0flPyFyt5C5HovKFyHle5L5PU+UvIzKnkZkejnJJk0yeZN0m9NJyTy7o/Tuhp4Tpw9AqJrjQow0qSnlSlPKVOLSnlRlPKixcq0p5UpTyosXKrKeVKU0qLGkqsppU5TSs60inYzSfbu0rW9D6R9O9DBq/t3pD0PoYWrendo+jejwtV7cnKaUEcSymhHgyDI6GkLTwOjSDIaRN6VOQkNIaZPMovSpyEh5HTJ5EWrkdDwOhRWkEHdhaWHrqnobomtHIm1PbNuL70z7rfiOfus+4zbjTus+3Vw5e0NROxXSdbxz0OjZgQ+YqlD5yvjBMRp48suq25g44188ZuPDRjDHrpvzwnniUnEvnjWzxs721nDLOEbw/jZOM3yZ+xfm83XB+I74Px694fxDfD+K5+jLr5vF5OH8ZeTi/HtcnD+MnLwujj6Obvh4++NHWHpcnEzb43Rz05+uWG5JY1awlrLaVnYhYClyXoyKaO6GRNXyMUyWRTMYduv5mypkuYeOXt2/M0MEd2wsdMohQ7DssP0NLY7sOzwvTunO7ceJ2PCkPIWQ8ela8mQ+YpmFzFMptVIaQ0gSGkLVY7oLDBRKVhLA6PQVqcL0MgiQkDoehjiWHQU1LThUpTUtXEUBBy0Gh5U4aUqcUlUlRlNKmqi8p5UJTyoq4vKaVGU8qLFyrSm7SlNKixpKp27snbu0YvT9h6JaHYkK0/p3pPt3peJtWmjTSE0aaGDV5o8qEqkqbFRaU8qMqkqKuKw0TlPKirkUikicqmWVrWRSQ8yGVcxlemk5dMmmTzJ5lHo/KPkLFrkmsnKmxKp6qmkN1rIztDWktbdrSGtNeeWPXZtbQ1p2tJa0354YddhvSGqfVS025jn66JpOnpK2kYWjFMJRXB2CVo42vjjLxtnEw7dXzauONOMocca+OObquziKZytnJcRbMYdVvIOcHmBzFJGVqvKV4098TX5C4TOk9cPM5OFk5eH8exvjZuTibcfRzd/N4fLw/jHycT3OXh/GLl4vx1cfRy9/N42+NDWHp8vEycmHVz2w64YdZJctOsp3LWdM/KPQyH8jIVqueQkPI6Q0jDqur5wZDwsFhXXzcHsLQtJdJnJ3s10F0ndFulzhnfqr6D0l6D2r80/qt6cj6cPzH6vOh8pynldFcsquVMpZqkqauKwSSm7IzB2XsOzhU1pe3dgpJhLKMI4aD2USMKWjQqomlpTUq4iuBzlJHseyuI4eU0qfZpU1UVlPKjKaVNVF5TyoSnlTVxeU0qMp5UWLivYdk7HtOK0ewtC0OxILR7DsOw7Uk8p5UpTSgRaU8qMp5U1cXlPNISnmmdaReaPNM80aaRYuVqzpbOmPOlsaY9RtzW3FXwycemnjrDpty05UkTxVssbV4W5T1F+iaiuajqMm4zbbOSMvJHRxXN3GTbPqtO4z6jq4c3SOqnVbkty3lYWVGwli9wW4XKzvLNYWxe4JctJ0yvKUimY7yfOTtKcrcbZxMvHGzijHuun5xr4mvjZuKNfHHJ3XbxFsLZTzFcufqunmK5UynlTLKrkUkHoIeM7TxPWEN8bX0TWROmfXDzeXiYeXi/HscmGPl43Rx25++Hi83H/rDycb2ebjYOXjdnHbl64eXvCOst3JhDWHTz0xvDNcu6VuS+TvQnJZBHoEVrz/ABwWutJanyv060l060lq5wz67ddEtdaS1rOWF7N2Hotodq8p9H9OJ24eR6Y5TSpSnlFhTpbNUlQlPNIsaTpeUe0pofRYrVO3dp9u7OQaft3ZOxlPC0/ZonKaUqcUcEElBQpgOFSUp7C2LjOwrhd0rSwou6HorTkAXdO6TVSDKaUoxKopKeVKGlTVRaU0qMp5Uqivbu05Tdko3buy9u7Bj2HYO7NOGlNKmaUjkUlPKlKeVNXFZRmk5R7QuKzQzSXYzRYbRna2Nsc0tjTPqL5rfx6a+PTzuPTXx6c/fLo5r0OPTRmsXHpoxpzdRtK0dk06ULShVHcZ+TLVpHWW3FY9csW8oaw3awlrjdPPbn64YrgPm13jD5r/AER+TJ8y3jbPmW8ap9Bfkw6407hu1xpa42k+jLr5Mng2cL/Mc4X7Z/mHHlr48p4w1ceWXXbbjhbjy1YiPHlpxHN106+OVcxXMJmKSMbW85NFISHjO1Uh4pE4eVnVYcLHSuSV5R3ll5cNuohyZac9MuuXmc3GwcvG9flwx8vG6uO3N3w8jk42beHqcnGy743Tz2wvDz9YJcte8I6y1nSPLPYWq6ieouJqdTtPSVcjPqktJT0laSMrS0lPQsUggU1gWGWA5zgMYDQOnKxGnlPKkbtNip0rKPpKU3acXOj9j2n2IxWn7GUgymNUlPKlKeVNipVZTJyniK0hg6F3RaeF6L0p07yqVN5T6DpXy7yfovKfl3lTyPkvRzlLy7pXy7ynVYj0PSnkvQ08KMHpwMZTSlgxNOHlHsnZolUM4O3FqsEO3O7PSwexlKI0YeU8qcppU1UUlHssFKzOgDIAeVTFSkVzE1UaOOtfHpjw04rDuNeW3j0040xYrRnTn6jeVqmjdoZ0pKzxRqSw3+j0cTYjckuGnyHhc6T5ZbgPDTcFuT9nOGe4JcNNyS5OdH4ZdYT1hq1lO5XO2fXzZvAzC3kZlp7Z/mXGGjGS5ytiJvS+eFMRozEcrZZdVtzyrlSJ5p5WVrSRSGhJTRFp4eGlJKaVJyH7HsnbuyPDVPUN2FOVF5Z95ZeTjbtRHeWnPTHrh5nJxsnJxvV5MMnJxt+e2PXDy94Z95ejyYZOTDo56ZdcMOspajVvKGsujnph1yz6idi+olqNpWHXKVhbFLCWLlZ3klhaewtPU4SwKahT0sK4a49LGLoOlfIWK1nYn043TujSAx0g9EqV0M7oeiWBo7oeiN0PAkGQqqHikTikRWkp4boIeRnWkL0PRpDdFqsT8j5U6Hoeh5T8j5U8j5T6OcpeXeVug8l6ViFyW5XuS3JzosQsDpW5Lcq0sTEendDRjoICmrgiEFKo5znDRgC5x6Qw8JDQHFIaEimU1UNIaR0imcptVgTKmcmzhXOEWqkDGWjELnC2csuq0kPlbKecqyMq1imapKlFMoqlIpCZiuYiqdIPk8ybynRiNyS5aLkmsjTZrE9Ro1EdRUqkdROxXSdaSlYXp0jhitT5NIrlKKSi0TlbNUzUZTyoq5F5VJUJo80iqXlNKjNHlRTxWUe05R7SeKdj2n6H0Dw/buydj2CsGp6h+y04i8s+8s3Jhs0huNOazvLz+TDJyYelyZZeTDfnpj1w83eGfeXocmGbeHRz2w64YdZS1GveEN5dHPTn65ZrCWLaidjWVjYlS09harUYSwLD9B0ep8k6cbpx6PLP5C5V6CxUrKxGwPKvkPKtRifQzJ/I+RpyFmTeTTJplNqpCeR6P5HynVYn0aQ/kZkaeFkPI6Q8ibVyDIeQJDyM60gyD06GSuB0PQiRukHpwwjd07oXJVCWFuVS2DTxG5JctFyS5P0MQsDpW5JYelhHDYFMDBIPZHDODsSPXOc7syEYWGhkplXKOVspq4rmL5yniNGIzrSHxhbGHYyvjLK1rIGcKZwfOVZhla0kTmTTKkyPlFqsLIfMGZPnKbVSDmLZhc5WzlnaqQc5PMmzk8yztPErlPWWq5T1kSkx7yhuNu8s28tJQyaiVaN5Q1GkoTru3UO1GeU8qMppoGvNHmmeaNNEGmaPNM00eaTTaZo80zTR5pFio0TRppCaNNJNbse0vQ+iNTsfSXp3oyV9BaT0HoFhrUtGtLTKxHeWfeGvUS1lc6ReWDeGbkw9HeWbkw257YdcPO3hm3l6HJhl5Mujjpzd8sWso6jXvKGsunnpzdcoWF6VuS+V+mflPoOlfIeR6Pyn05Ty4ej8M3QdKdO6a65rEvLvKnTuj1OJ+RmT9D0NGEmTSG6HpNqpC9D0aQek2rkL5Hyfoei08JMmkNIaQtPAkNI7oQbhB3ZDTODt3ZYemEvY9lVSmglhoitII9OhpEWtJCeQuVvIXKfSvLPcp6y1aylrKp0V5ZdQlX1lHUaSs7CV3bqVeJ0/Y9kgylg03YhBgMYaFhoAfP8Aq+Ecr4TVRfDVxxmw08bPpry04jTiM2GnFYdN+VsxSRPNVlZVrDSDI6GiKuR0yeZdIpIi1Ujs5WzC5iuYztPDZikhcniKMdYTWVS2EnGbeWfeW3UQ3lcpMG8s+8t+8s28tJQx6idX3lHUaygnY+i0tpjVZoZpHsZoYetE0eaZpo80Vh60zR5pmmjzSbDlaZo00zzRppGKjR6H0hNDNlil/TvSXp3oBb070l6d6AV7d2n6d6IYa0mnei2grCbjPuL6qG6vmsuozckZeTLXtm26OK5++WTeUNZatxLUdHPTm65Zrktyvch5aekeEfIeVvLvI9HOEfLlvLi9H5YendGd06tcGF6d0fp3R6WE6d0fp3Q0YXp3RundEcjuh6dIaRFq5AkNIMhpE6vC9D0bp3Q0YDuh6BSLHA6uMnODtxHDDCjEWtJDQ8JDRna15ikPITKmWdrbmGkHyMPIz1pIlcpay02JaycqbGPeUNRs3lDeW/NY9Rl1C9LayTy2lY2E6NIbyaZGjCyDIpMGmE6rE5DSKTIzA08DMWzCzKmYVqpFcNGKhlbDOtOWnFaM1lzVs6ZWNuWrOlc6Zc6VzplY1jTmqSs+dK50ysaxfKmUc1XNZVpFYpEpTzSKa0ppUpo00mxKvbiTQ9kQVPUV7JQWM28s3Jlt1EN5XKWMG8s+8t28s28teaTHqJ1o3lLWWspJO7Nch0eg0p4SRSRNqoaU0pZBTpw/YzSfYdkpb0abQ9DNDDlaPQ+kJo00WKW9D6R9O9Ea3oPSN2F2MGrey3aN5CXkGJtW1tHWiXkT1tc5ZWjvSG6Otp6015jLomkrFLStZWNidy7yp0MyfovKXkfC0waYL0flDw5omHF7Py8MSdm7d2vNwwh2J6VjndC49TgdOc4aMEZANE1cgw0gQ0Ra0kHpzhLRhQpgqpU2EoDS1Wpxzg7DsrTkOMpOxlRa15ikppU5TSs61kVlVzUM1TNZ1rGjNPEc1SVnVw9T1D9lpwVDcR3lp0lqNeax6jNcl8NFyHhrOmXlGYPONWYVzxlejnKE4zzjaJxmnGn2rwzTj/B8NXzD5/g9H5Z5g0yr4d5PR5LIpkshoFSK5quahKeVFXGjOlc6ZppTOmdjWVqzpbOmPO1c7ZWNZWzOlJpjztSbZ3lpK1zR5tknIeciPI1rmzTbLOQ82V5LWqaNNMs2pNpvJr9utSmh9JwDpLUUtJoQYzbyz7w2aiOouUsYt4R1hs1lLWVzovLLcB4aLgPB+j8ozJ5lSYN5TeleUvIWLXJLC0YlSWn0lqrhD6dNJ2h6Vg1eaGaQmh9jD1o9u9oe3XZYeq3ZLtK7T1s5yi9LXkJeRG7Tu1zlne17yEu0bsvtc5Z3pa6Lan6Hs8LTDIEPIWjAmTzI5yrnKb0qclmDzB85UmUXpU5TmHLzLk+j8vjJo00zzR5p6ryWiaNKhNHmjTYr2Pac0Po9TYfsOy9u7Aw/Yyp+nek1Ui0ppUZo80itIrKPac0b0SsN2Wu7LdHKVgWltddJ3StRg2u7Tug9ARXsZUfQ+k2Li00aaRmjTSbGkq80pnTNNKZ0ixcrVnSk0y50pNosaStHoO0pt3osGntLQ9O7VE0OjTIQ8PSwc5WzkmVsptVOTZweYdk8Rel+S+C3KtJqnKViVhKfVS1ppKixwdkui+1pXmjTTN7Gcgw5WqbPNsn0H6JsXK2zkPORgnKacyLyudPRnKecv682c36ec/6i8Lnb0pynnK82cx5zF4P09Kcp5yvOzzKZ5k3g/T0c8ik5Hn55f1XPKi8qlb5s02xZ5VJyM7yuVq9BdM/0deRPk1bU9Ul5CXkGGOiWBdl9g8HoOnenSptVIPTuh7d2nVYWxPSlqWqqJsS2hpbdZ9VryzpLSWjqp2tYztP6H0l270rC1X0F2n6LdDB6Uu09bLdEtVIzvQ3RLotpbWkjK9G9O7IKsTqkp4nFMoq4fKuYTMVzGVrWQ+YrmEzFcs7Wkh8xSQkPGdqpDSOdK4jx+ezRppCaNNPbx4etE0eaZ5o00WBomjekJofQC3p3pL070CV9D6R9O9FVReaPNM80aaTYqNE0b0zzQ+ixWregukvRbsYVPdEuiXRLtUiae7D2ldB6Vhat6GaQ9D6GDV5o00zzZpsryqdNM0eaZZs82i8rnTXNnm2SbNORF5XOmqbH2yzk/R+heT9NXsZtmmzTZYetM0fOmWbUmysOVrzpXOmOch5yIsXK3TZvbFOX9H7fqfKvTZeRPXIy3nT1z/pzkr0065EdcjPrm/Udc36155ZXpovIW8rJeb9Jeb9ayM702/X9d9WH7O+x+R6b/r+h9v1h+36F5v0vJ+m/7O+/6877B9v0vKvb05z/AKac/wCvLnP+mnP+l4P29ac/6pnn/XkTn/VM8/6XlU7evnn/AFXPP+vIzz/quef9TeVTp7Geb9VzzPIzz/q2ef8AWd5XOnr55lJzfrys8/6pOf8AUXhpOnpfb9C8zz/v+lv9H6jwr09C8xLz/rz7/R+p3+j9Hg/b0vt+u+368z/6P10/o/U3g529Scv6ecjzM8/6rnm/Wd4aTp6M2PtinN+m+v6nwv01XaetI3kLeQ5ym9G3pDVHW0taacxlaGqnaNpLWsjO13buwDtSdHsLXOMtLS01CxURU6B7A6VKiwnRpB6NIelI7MVzCyHyztacnzFcp5UzWVbcq5PKlKaaZ1pKtKaaR9D6Th6v6ch7cWHr89mjTTP6NNPcx4GtE0eaZpo82MPWiaH0hNGmiwat6d6S9O9DBq3p3pL070MGrTRppGaGaLFTpead7R9D6LD9K+i3SfoLoYNPdEuiXRbpUhWmug9J3QejxOq+nekfTvZ4Wr+ze2b272MGtU2acjJ9B+ibyqdNk5BnJ+sf0H6FeVTptnIM5GKchpyJ8qnTbOQ85GKch5yJvKp02TkPORinIP1T5VOm6cv6P2/WD6heb9Lyr09D7/oX+j9edef9Jef9Hgvb0b/R+k1/R+vOvP8ApLz/AKqcJvbfrn/U9c7Deb9Jeb9XOUXptvN+l+36xXlD6rnKfTb9Xfb9Yvo76DBrZ9v0Lysf0C8gwemu8ofVk9u9jD9Nn1/TTlYZs02WH6b5y/qk5nnzZ5yFYqV6Oeb9Vzzfrzc8imeRNip09TPN+rZ5/wBeVnlVzyovLSdPVzz/AKec/wCvLnMf7fqLyudPS+/6S/0frBeYl5v0vJ+m7X9H6nf6P1g1zfqd5h4L29H/AOj9Gf0fry/t+mnN+i8HO3r5/o/V8c/68bPN+rY5/wBZ35tJ9Hs55/1Sc368nPP+rZ5kfmv9Hpfb9d9WCc36acv6PA9td5C3bP8AV3s5ym9LXRe0/bvR4nVO3J+h9DBqnbu0/TvQGnCl9B6NJgL6d6MjGhPQygKQ0qc0M0mqi0pppH072mxUrR6d7Z/oH0T5V6afbvoy3lD6/o8D21/RzH9f1w8D2+F9mm2SbNNvYx4etc2ebY5s82MGtc2ebZJs82MGtPsfTPNj7PBq/ofSHsZoYPS80aaQmhmiw50v6H0j6d6LD9K+guk/QXRYenuiXRbol0eDT3Rbol0W6PC090F2ldBdHhar7d7Qugujwa0ew+jP7d7LBrT9HfRl9j7LFStc5DTkZJs02mxUrZOQ85GObPNpsXK1/R30ZfbvacPWm8pLys95CXZ4WtF5f0l5We7Jdnha0XlLeX9Z7oPR4Wr/AEC7R9O7MlfY+0ex7MK+3e0u3dkFfQeiduBqendkGEZ+zSkgwtPFJTzSUPCVIpNKTSMNKSovNqTbNKeVNVGmchvozeh9JVq95C3kS9Fuhg0+uRO7LaS05CtP7Gcn6j27s8LWrPIrnlYpo+dleTnT0M8v6tnlednk/VM8ifKvb0c8p5yvPnIpORPk/TfOT9NORinIecheT9Nk2PtlnIachYetPsfbN9A+heT9NXsPoy3kC8o8l6avoH0ZLyl+p+S9Nn0H6MX1Gco8l6bZyGm2Gcp5yl5P02zY+2OchvoXk/TV9AvIy/Qt5f0/I9NV5SXl/WW8qd5v0/CfbZeb9LeZivN+kvN+n4L23/Zzz/t+uHge3yfsZtn9DNPQeY1TZ5tkmjzQDXOQ02yzZpsBrmxm2abNNmTTNjNs82abMmiaNNs82M0RtPp3tD0PssPVvYXSXoPQw9Uui3RPQegDXRbS2haANpbQCg3WltdSlp4Pp3ZQGqw3ofRBTpyKSmmkoaFqsVmjekux7I8V9O9J9u7IHuiXQdgYG0vYh0NLAcPTuhowBHoehowvQ9G8j5LT8l6cfy7yWq8l6Ho3kZkafksgyHmRmS0/JZDSGmTTJeleSyGkNMjMl6OclkNIaZHpOq8hBjundDRgiAjTxwUQGjC0lilhbDibE3HsL0pOAaUOnAjzR5pHsewGibPORmmhmiw9a5yKTkY5s02WK1snIacjJOQfonBrX9A+jN7C8h4NaLyFvIz3Zbs5yi9NF5f0v1ZryFu1eU+mr6jOX9Y/o76DyfpunKecv6wTkPORN5VOm+co/VhnL+m+heT9Nl5SXl/Wa8hLyHOSvTReVPXKheRO8ipyi9NF5SXlZ7sl2ryn00/VzL7cPI9PB7GUot3KeU0qcNC08UmjTScNKWnis0aaRlN2ejFpo00hKaUaXleaNNISmlPRi3ofSUo9jTxT070Tt3ZaMP2HYCNPy5wyD0WqnJeg6U8u8p9KnKNgdLeQ8l6V5R6DpbyHkvR+UundKeXeS0/JOhkP5d0WnhRN07oaMBxundDRhendH6d0NGE6HyfyPkaPKfk0yp5GZLT8p+R8qTJpkvR+UvI+VpgZgvSpyj4Hwv4HwXpXlDyMwt4HwXo/KPk3lXy7yXo/KcyaZUmRmS9KnJJkZlSZHyn0qcp+XeVfLui9K8pdB0pYFh+ivJHDYB6nHOAT0sDp3Qu6VqcLYWxToLD0vKfQdKWFsPS8p9ONYFh6XkOx7Dpw0sNNGmkx7IYpNGmkux7AU9O9J9u7OJprol0FpLVRFG6LdFtJdKSf272jdB6AaJs05GX2PtKta5yD9GSbNNjBrV9C3aHt3o5CtVuyXZLot0pFp7ot0S0vZhT05PtxB5Ql7NFazwYaBDQtVIMF0EtVjh7ABow3ZpU+x7GlisppUZTynoxWU0qUp5S0/J5RhYaD0fk0NCw8L0qcjIaQIeRN6VOXSD5NIbpN6XOU/IeVug8l6Pyj5Dyt5DoaPKPl3lXoOi08T8u8qdO6GjE/LvKnTuhownl3k/Q9DRhPI+TzJpktPynMmmTzJpkeh5T8mmTzJpC9H5TmTTJ5DSJ9HOSzJpg8hplPpc5T8D4VkHovSpyl5DyrYWwaeJ9O6NS9jRgyGkL2MpWnIaQ3QSinWkg9BYYKWnhLC2HpacqbE7Ap6SqlRYDnOVpY4XCNLHdO6cJ6ML0WxQOh6LynYXpXoOj9DylYHSthbD9J8k6Do/QdHpeQcLuhpYDqIVUqbC1O09T0qVnYTVTtNqpaqtRY66JdBaS6Glh/TvaV0HoBf2abZ5oZoE0zQ+kJofSiW9Ban6D0eg9oeiXQei0Yftyfpw03nymlSmjylqcVlPEpTylqpFI4vbuy1WD2HYWltBYbt3pPt3oyVmjzSE0aaAaJo8rPNKZ0NUvKeVCaPNFpyLSnlRmjTRaqLynlZ5pSaSqLymlRmzTSVRZxJofRKMWh6C6MhAOy+gDOL6D0Ao5P0PoGo6E9GlIzyDCyjKnTPBL2PZaZxJ2PZaMPDQk0M0Vpqw0Smjek6uKx3afsLsGe0mtEuya2cK010W6S1sl2pOr+jTTN7NNlYcrVNGmmabPNpsXK0endoex9krVey2k9O9AaNCh6D0Cc4Ow7PSMPZO3dnpH7HtP070YU7d2n6d6IKduJ6d6Gg1LQ9BdHKVGlC6LdKiKfsCeg9KJTstpfQXRlXWp6o3SetKlRYTVS1Ta0lqqlZ2F1U7TapKaQtC0LS2mk3oZpPsPRkvNGmmf0PsyaPbvSHp3oaFvQekfTvRaFfTk/TiPGKU8qEp5TJeU8qEp5UqV7d6T9O9AH7LdFui9mR+w7J27syP6GaS7H0AvNHmmaaPNg9aps82yTZ5sla1TZptlmzTZHrXNmm2SbNNpw9bJs82xTkPOQsVrZOQfbJOQfoMPWv2Htm+jvoMGtF2W7QvIW8h4WtHsPozXkD6DBrV9B9sn0GchYPTZNmm2SchpyFYqVsmx9ss5B+iMVrV7H2y/R30GHrX7GbZPoM5Cw9a5s3tknJ+j9E4crX9HfRk+jvr+lita/oF5WS8v6W8v6MHpqvKTXIzXlJeRcib00XkJds95A9qxGtPs02yezTZWHOmych5yMc5DTkTi502TkH6Mk5B+hYfpq9j7Zfp+u+hYfpq9h7Zvo76DD9NHt3tm+gfQYNafbvbN9HfQ8L00+w9s30d9DwvTT7D2zfQPoML01/R30ZPo76Fg9Nf0C7Zfo76fpyFemm7JdoXkLeRUib00fQPozfQPorC9NXsLtm+gfQYXpe7JraN5C3ZlafWiXRLst0pFNaWh2HZkFLTFppLS9jSUyH070S0OwSvp3pL0HoBX0PpH0PoBX05L04jZ5TSpSnlUlWU00lKPYNX0HpPt3YCnoOydu7Mj9h2XsOwRu3dl7d2Af0M0n27sBaaNNIdm7LD1ebGaQmhmhh60TZptnmh9Jw9aJs05GX2PssPWqchpyMnsfYwa1/R30ZfY+zwa0XkLeRD2F2Bq15A+iF2HsYWtH0GcjN7GbGHrXOQ05GSbNNlYcrZOQfoyTbvp+pxXpr+gfRl+jvoWH6a/oM5P1j+hpyDBrZOQfqxzkH6J8q9Nf1/QvL+sv0LeQeT9NV5QvL+st5C3kGF6arylvJ+s15P0PorCvTT9He2b2Ps8TrTNmm2WbGbLD1rmxnIyzY+yw/TV9B+jL7d9Bh+mr6O+jL9A+gw/TX9f0PqyfT9D6/peR6bPqH1Y/r+u+g8j02fX9d9WP6D9D8l6a/o76Mn0d9DwvTV9A+jN9A+gwvTT9HfT9Zfo76DyPTX9HfRk+jvoPI9NV5C3kZvoF5FYn00XkD6M/sPZ4WtP0D6M/sPYwa0XkC7Z7sPYwav7d6Q9DNDBq/oe0Zo8oB+wodhaAFTp7U6aS2ltG0lpkPYdltDsA3Y+k+w7AV9OS7cQL2MpB7USnY9p9j2Aft3ZO3dmD9u7J27syP27snY9gjdu7L2IDux7BwBu3dlEGft3ZXdlgP2PZO3djD0/bvRO3dlg0/ofSfY9jBqnofSXbuxg1X0F0n27sjNdB6L2HZkf0PpLt3YC00abQ7H0R6v7d6R9O9Fh6t6D0l6d2MGrehm0ZoZSw9X9j7Q9D6LD1X2F2l6C6GDVLsvtO0PQwar7d7R9O9Hhat6H0h6H0MLV/QzaE0PoYer+x9oenehh6v7d7Q9B6GDV/YfRC7L7LBrR9A+iHsPQwav7d7Q9B6PBrR7H2z+nehha0+3e2f0Po8LV/f6HtH070MGrew9o+nehg1b272j6H0eFqvsPaXp3o8Gqene0vTuxhap6d7T7DsYeqeneidu7GDVPRppKUZRg1aU0qUppSw9V7d2n2PYwaa1O11pbTwtC0lo2ltPC0LS2upaC0ew7DsvZGftyfbgDD2UQB7HsogD27sHGQ9u7Bxg3YlEEIhHACICA4XRxhwgIDnOcA5znAOc5xBzuwcRj2HYOIO7d2AAD27sHAD2PZXAzdj2QQDdu7KMIGGFggzdj2VxGPYWgFAdaHbqAJ3buwcAPY9lcYN2PZHED9j2R3YM3YegLQDei+i0OwDeneiCAbt3ZOxMjdj2QTI3ofRBAN27sodgH7d2VxkbseyuAN27svbjwh7d2DhgHt3YCDESwQDQYU0ANKPZRBm7d2DhhOtC11CmQUlNS0AtLTUtIFoDS0jc4HEH//2Q==") center / cover no-repeat;
  background: var(--dfx-wall-bg);
}

/* The 静光 background preset keeps glass's layout, but reuses the old Still color feel:
   a much more transparent white wash and the same blue-ink type palette. */
.dfx-root.dfx-glass-strong.dfx-wall-still {
  --dfx-glass-tint: 16% !important;
  --dfx-glass-pane: 18% !important;
  --dfx-glass-menu: 40% !important;
  --dfx-glass-foot: 22% !important;
  --dfx-glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, .24), rgba(255, 255, 255, .05) 46%, rgba(255, 255, 255, 0) 88%);
  --dfx-glass-glow-a: none;
  --dfx-glass-glow-b: none;
}
html[data-ds-theme-source="light"] .dfx-root.dfx-glass-strong.dfx-wall-still:not(.dfx-theme-dark),
.dfx-root.dfx-glass-strong.dfx-wall-still.dfx-theme-light {
  --dsw-alias-label-primary: #142033;
  --dsw-alias-label-secondary: #2b425a;
  --dsw-alias-label-tertiary: #3b536b;
}
html[data-ds-theme-source="dark"] .dfx-root.dfx-glass-strong.dfx-wall-still:not(.dfx-theme-light),
.dfx-root.dfx-glass-strong.dfx-wall-still.dfx-theme-dark {
  --dsw-alias-label-primary: #f0f5ff;
  --dsw-alias-label-secondary: #c9d7e9;
  --dsw-alias-label-tertiary: #a3b6cc;
}
/* floating surfaces */
.dfx-root.dfx-glass-strong .dfx-bar {
  margin: 2px 4px 0; border-radius: 18px; border: 1px solid var(--dfx-glass-hair);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 16px 40px rgba(15, 23, 42, .12);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.05) brightness(1.02);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.04);
}
.dfx-root.dfx-glass-strong .dfx-body {
  gap: 10px; padding: 10px 4px 4px;
}
.dfx-root.dfx-glass-strong .dfx-side {
  border-radius: 12px; border: 1px solid var(--dfx-glass-hair);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 18px 46px rgba(15, 23, 42, .14);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.04);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.04);
}
.dfx-root.dfx-glass-strong .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-side,
.dfx-root.dfx-glass-strong .dfx-listpane,
.dfx-root.dfx-glass-strong .dfx-preview,
.dfx-root.dfx-glass-strong .dfx-foot {
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8) brightness(1.05);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.6) brightness(1.03);
}
.dfx-root.dfx-glass-strong .dfx-listpane {
  border-radius: 12px; overflow: hidden;
  border: 1px solid var(--dfx-glass-hair);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 18px 46px rgba(15, 23, 42, .14);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.03) brightness(1.02);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.25) brightness(1.04);
}
.dfx-root.dfx-glass-strong .dfx-rows { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-preview {
  border-radius: 12px; border: 1px solid var(--dfx-glass-hair); border-left-width: 1px;
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 18px 46px rgba(15, 23, 42, .14);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.04);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.04);
}
.dfx-root.dfx-glass-strong .dfx-foot {
  margin: 4px; border-radius: 12px; border: 1px solid var(--dfx-glass-hair);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 12px 32px rgba(15, 23, 42, .10);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.25) brightness(1.04);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.25) brightness(1.04);
}
.dfx-root.dfx-glass-strong .dfx-crumbs {
  background:
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair), inset 0 1px 0 rgba(255, 255, 255, .6);
  border-radius: 10px;
  -webkit-backdrop-filter: blur(calc(var(--dfx-glass-blur) * .5)) saturate(1.2);
  backdrop-filter: blur(calc(var(--dfx-glass-blur) * .5)) saturate(1.2);
}
/* Sidebar menus are portaled to <body>, so they cannot inherit the root glass
   variables; give the portal itself the same frosted surface. */
.dfx-menu.dfx-menu--glass {
  --dfx-glass-blur: 80px;
  --dfx-glass-menu: 20%;
  --dfx-glass-sheen: linear-gradient(180deg, rgba(255,255,255,.62), rgba(255,255,255,.16) 42%, rgba(255,255,255,0) 86%);
  --dfx-glass-edge: rgba(255,255,255,.85);
  --dfx-glass-hair: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
  background:
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  border: 1px solid var(--dfx-glass-hair);
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    0 30px 74px rgba(15, 23, 42, .22);
  -webkit-backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.2)) saturate(1.12);
  backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.2)) saturate(1.12);
}
.dfx-root.dfx-glass-strong .dfx-menu,
.dfx-root.dfx-glass-strong .dfx-popup,
.dfx-root.dfx-glass-strong .dfx-overlay .dfx-dialog {
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  border: 1px solid var(--dfx-glass-hair);
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    0 30px 74px rgba(15, 23, 42, .22);
  -webkit-backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.2)) saturate(1.12);
  backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.2)) saturate(1.12);
}
/* Quick Look adds its own dark scrim above the glass terminal; nested backdrop
   filters can flash the tab strip until Chromium re-samples it. Drop the
   terminal blur only while the overlay is open. */
.dfx-root.dfx-glass-strong.dfx-quick-open .dfx-term {
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
.dfx-root.dfx-glass-strong .dfx-term-tabs { transform: translateZ(0); }
.dfx-root.dfx-glass-strong .dfx-term {
  margin: 6px 0 0;
  border-radius: 12px;
  border: 1px solid var(--dfx-glass-hair);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 18px 44px rgba(15, 23, 42, .18);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.2);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.2);
}
.dfx-root.dfx-glass-strong .dfx-term .xterm-viewport,
.dfx-root.dfx-glass-strong .dfx-term .xterm-screen {
  background-color: transparent !important;
}
.dfx-root.dfx-glass-strong .dfx-group {
  background: transparent;
  border-color: var(--dfx-glass-hair);
  box-shadow: none;
}
.dfx-root.dfx-glass-strong .dfx-groupsum {
  background: transparent;
}
/* in-panel controls + settings inherit the frost */
.dfx-root.dfx-glass-strong .dfx-search {
  background:
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border: 1px solid var(--dfx-glass-hair);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge);
}
.dfx-root.dfx-glass-strong .dfx-viewswitch {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border: 1px solid var(--dfx-glass-hair);
  border-radius: 10px;
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge);
}
.dfx-root.dfx-glass-strong .dfx-foot-kb {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
  border-color: var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-term-tabs button, .dfx-term-tabs .dfx-term-hide { color: inherit; }
.dfx-term-tabs { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-term-tab {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 22%, transparent);
  border: 1px solid var(--dfx-glass-hair);
  border-radius: 8px;
}
.dfx-root.dfx-glass-strong .dfx-term-tab--active {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
}
/* settings dialog surfaces */
.dfx-root.dfx-glass-strong .dfx-set-nav {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
}
.dfx-root.dfx-glass-strong .dfx-set-pane { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-set-card {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-color: var(--dfx-glass-hair);
}
/* settings internals */
.dfx-root.dfx-glass-strong .dfx-set-foot {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
  border-top: 1px solid var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-set-preset {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-color: var(--dfx-glass-hair);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge);
}
.dfx-root.dfx-glass-strong .dfx-set-find {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-seg {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-seg-btn { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-seg-btn--disabled { opacity: .42; cursor: default; }
.dfx-set .dfx-seg button.dfx-seg-btn--disabled {
  position: relative; opacity: 1; cursor: not-allowed;
  color: var(--dsw-alias-label-tertiary, #8b8f94);
}
.dfx-root.dfx-glass-strong .dfx-set .dfx-seg button.dfx-seg-btn--disabled:hover::after {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 74%, transparent);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair), 0 10px 24px rgba(15, 23, 42, .14);
}
.dfx-set .dfx-seg button.dfx-seg-btn--disabled:hover::after {
  content: attr(data-tip);
  position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%);
  padding: 4px 8px; border-radius: 7px; white-space: nowrap;
  background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-secondary, #5a616b);
  box-shadow: 0 8px 22px rgba(15, 23, 42, .16), 0 0 0 1px rgba(15, 23, 42, .08);
  font-size: 10.5px; font-weight: 400; line-height: 1.2; pointer-events: none; z-index: 60;
}
.dfx-seg-btn--disabled:hover { color: inherit; background: transparent; }
.dfx-seg-btn--on {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
}
/* consistent spacing + visible card edges in glass mode */
.dfx-root.dfx-glass-strong { padding: 6px; }
.dfx-root.dfx-glass-strong .dfx-bar { margin: 0 0 12px; }
.dfx-root.dfx-glass-strong .dfx-body { gap: 6px; padding: 0; }
.dfx-root.dfx-glass-strong .dfx-foot { margin: 6px 0 0; }
.dfx-root.dfx-glass-strong .dfx-side-resizer::after { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-side,
.dfx-root.dfx-glass-strong .dfx-listpane,
.dfx-root.dfx-glass-strong .dfx-preview,
.dfx-root.dfx-glass-strong .dfx-foot,
.dfx-root.dfx-glass-strong .dfx-term {
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    0 12px 30px rgba(15, 23, 42, .10);
}
/* option 1: address bar + toolbar share one card */
.dfx-root.dfx-glass-strong .dfx-bar {
  margin: 0;
  border-radius: 12px 12px 0 0;
  border-bottom-color: transparent;
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge);
}
.dfx-root.dfx-glass-strong .dfx-toolbar {
  margin: 0 0 6px;
  border-radius: 0 0 12px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, .30),
    0 10px 24px -14px rgba(15, 23, 42, .18);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
}
/* one material for every card, matching the left sidebar */
.dfx-root.dfx-glass-strong .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-toolbar,
.dfx-root.dfx-glass-strong .dfx-side,
.dfx-root.dfx-glass-strong .dfx-listpane,
.dfx-root.dfx-glass-strong .dfx-preview,
.dfx-root.dfx-glass-strong .dfx-foot {
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
}
.dfx-root.dfx-glass-strong .dfx-toolbar {
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
}
/* toolbar is the lower half of the header card: no second sheen at the seam */
.dfx-root.dfx-glass-strong .dfx-toolbar {
  background:
    var(--dfx-glass-noise),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
}
/* single hairline between address bar and toolbar */
.dfx-root.dfx-glass-strong .dfx-bar { border-bottom-color: transparent; }
/* address bar and toolbar share one flat fill; the divider is a single 1px line */
.dfx-root.dfx-glass-strong .dfx-bar {
  background:
    var(--dfx-glass-noise),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-bottom-color: transparent;
  border-radius: 12px 12px 0 0;
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge);
}
.dfx-root.dfx-glass-strong .dfx-toolbar {
  background:
    var(--dfx-glass-noise),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
  border-radius: 0 0 12px 12px;
  box-shadow: 0 10px 24px -14px rgba(15, 23, 42, .18);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
/* one card holds the address bar and the toolbar, so there is no seam */
.dfx-root.dfx-glass-strong .dfx-headcard {
  margin: 0 0 6px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  border-radius: 12px;
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 10px 24px -14px rgba(15, 23, 42, .18);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.3) brightness(1.03);
  display: flow-root;
}
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-toolbar {
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
.dfx-root.dfx-panel-in--slide .dfx-body { animation: dfx-nav-in 340ms cubic-bezier(.25, .8, .25, 1) both; }
.dfx-root.dfx-panel-in--fade .dfx-body { animation: dfx-nav-fade 240ms ease-out both; }
.dfx-root.dfx-panel-in--zoom .dfx-body { animation: dfx-nav-zoom 300ms cubic-bezier(.2, .8, .3, 1) both; }
.dfx-root.dfx-panel-in--rise .dfx-body { animation: dfx-nav-rise 320ms cubic-bezier(.2, .8, .3, 1) both; }
.dfx-root.dfx-panel-in--bounce .dfx-body { animation: dfx-nav-bounce 520ms cubic-bezier(.16, 1.3, .3, 1) both; }
.dfx-root.dfx-panel-in--flip2d .dfx-body {
  transform-origin: 0 50%; will-change: clip-path, opacity, transform;
  animation: dfx-nav-flip2d 380ms cubic-bezier(.22, .68, .25, 1) both;
}
.dfx-root.dfx-panel-in--flip .dfx-body {
  transform-origin: 0 50%; backface-visibility: hidden; will-change: transform, opacity;
  animation: dfx-nav-flip 420ms cubic-bezier(.22, .68, .25, 1) both;
}
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-bar {
  border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent);
}
/* settings controls follow the glass material */
.dfx-root.dfx-glass-strong .dfx-set-row .ic {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 14%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 55%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-set-seg,
.dfx-root.dfx-glass-strong .dfx-seg,
.dfx-root.dfx-glass-strong .dfx-set-row .dfx-seg {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 10%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-seg-btn { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-seg-btn--on {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 26%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
}
/* Frosted selected pill in glass mode: no hard white block on the glass pane. */
.dfx-root.dfx-glass-strong .dfx-set .dfx-seg button[aria-pressed="true"],
.dfx-root.dfx-glass-strong .dfx-seg button[aria-pressed="true"] {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 5%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 16%, transparent), 0 1px 2px rgba(16, 24, 40, .05);
  color: var(--dsw-alias-label-primary, #1b1b1b);
  font-weight: 600;
}
.dfx-root.dfx-glass-strong .dfx-set .dfx-seg button[aria-pressed="false"] {
  background: transparent;
}
/* 快捷键 / 版本更新 / 关于 三页的卡片跟随玻璃材质 */
.dfx-root.dfx-glass-strong .dfx-sc-card,
.dfx-root.dfx-glass-strong .dfx-upd-ov,
.dfx-root.dfx-glass-strong .dfx-upd-card,
.dfx-root.dfx-glass-strong .dfx-upd-hist2,
.dfx-root.dfx-glass-strong .dfx-upd-set,
.dfx-root.dfx-glass-strong .dfx-about-hero,
.dfx-root.dfx-glass-strong .dfx-about-stat,
.dfx-root.dfx-glass-strong .dfx-about-links {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-sc-body { background: transparent; }
.dfx-root.dfx-glass-strong .dfx-sc-head { background: transparent !important; }
.dfx-root.dfx-glass-strong .dfx-sc-kbd {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 16%, transparent);
  border-color: var(--dfx-glass-hair);
}
.dfx-root.dfx-glass-strong .dfx-upd-ov .ico,
.dfx-root.dfx-glass-strong .dfx-about-hero .ico {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 28%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 55%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-about-item .ii {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 14%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 55%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-about-item:hover {
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 5%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-about-item .go {
  color: var(--dsw-alias-label-secondary, #5a616b);
}
/* small chips and badges inside settings follow the material too */
.dfx-root.dfx-glass-strong .dfx-set-head .tag,
.dfx-root.dfx-glass-strong .dfx-set-chip,
.dfx-root.dfx-glass-strong .dfx-about-thanks span,
.dfx-root.dfx-glass-strong .dfx-about-hero .acts .dfx-set-chip,
.dfx-root.dfx-glass-strong .dfx-upd-head .ci {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 16%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  color: var(--dsw-alias-label-secondary, #5a616b);
}
/* selected chips must stay visible on the glass dialog */
.dfx-root.dfx-glass-strong .dfx-set-chip.is-on {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 5%, transparent);
  border-color: transparent;
  color: var(--dsw-alias-label-primary, #1b1b1b);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 16%, transparent), 0 1px 2px rgba(16, 24, 40, .05);
}
.dfx-root.dfx-glass-strong .dfx-sc-ic {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 20%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  border-radius: 7px;
}
.dfx-root.dfx-glass-strong .dfx-upd-ov {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 12%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair), 0 14px 34px -18px rgba(15, 23, 42, .22);
}
/* preset cards need a visible edge on the glass dialog */
.dfx-root.dfx-glass-strong .dfx-set-preset {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 10%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 20%, transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 3px 10px rgba(15, 23, 42, .08);
}
.dfx-root.dfx-glass-strong .dfx-set-preset.is-on {
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 78%, transparent);
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 0 0 1px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 32%, transparent), 0 4px 14px rgba(15, 23, 42, .07);
}
.dfx-root.dfx-glass-strong .dfx-upd-ov .ic {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 22%, transparent);
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  color: var(--dfx-brand, #3b6cf6);
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .dfx-root.dfx-glass-strong .dfx-headcard,
  .dfx-root.dfx-glass-strong .dfx-bar,
  .dfx-root.dfx-glass-strong .dfx-side,
  .dfx-root.dfx-glass-strong .dfx-listpane,
  .dfx-root.dfx-glass-strong .dfx-preview,
  .dfx-root.dfx-glass-strong .dfx-foot,
  .dfx-root.dfx-glass-strong .dfx-term,
  .dfx-menu.dfx-menu--glass,
  .dfx-root.dfx-glass-strong .dfx-menu,
  .dfx-root.dfx-glass-strong .dfx-popup,
  .dfx-root.dfx-glass-strong .dfx-overlay .dfx-dialog {
    background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 88%, transparent) !important;
  }
}
/* ── 1.4.7 glass material: studio-style layered sheet ───────────────── */
.dfx-root.dfx-glass-strong {
  --dfx-glass-blur: 30px;
  --dfx-glass-tint: 46%;
  --dfx-glass-pane: 50%;
  --dfx-glass-menu: 62%;
  --dfx-glass-sheen: linear-gradient(145deg, rgba(255, 255, 255, .34), rgba(255, 255, 255, .10) 48%, rgba(255, 255, 255, .02) 82%);
  --dfx-glass-glow-a: radial-gradient(120% 115% at 8% 0%, rgba(111, 157, 255, .20), transparent 58%);
  --dfx-glass-glow-b: radial-gradient(110% 110% at 100% 100%, rgba(180, 149, 255, .16), transparent 60%);
  --dfx-glass-edge: rgba(255, 255, 255, .88);
  --dfx-glass-hair: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent);
  --dfx-glass-card-line: rgba(255, 255, 255, .64);
  --dfx-glass-shadow: 0 28px 70px rgba(15, 23, 42, .16), 0 8px 22px rgba(15, 23, 42, .06);
}
.dfx-root.dfx-glass-strong {
  background: transparent !important;
  isolation: isolate;
}
.dfx-root.dfx-glass-strong::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -2;
  pointer-events: none;
  background: var(--dfx-wall-bg, transparent);
  opacity: var(--dfx-wall-alpha, 1);
}
.dfx-root.dfx-glass-strong::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-image: var(--dfx-glass-image, none);
  background-size: var(--dfx-glass-image-size, cover);
  background-position: var(--dfx-glass-image-position, center);
  background-repeat: var(--dfx-glass-image-repeat, no-repeat);
  opacity: var(--dfx-glass-image-alpha, 1);
}

.dfx-root.dfx-glass-strong .dfx-headcard,
.dfx-root.dfx-glass-strong .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-side,
.dfx-root.dfx-glass-strong .dfx-listpane,
.dfx-root.dfx-glass-strong .dfx-preview,
.dfx-root.dfx-glass-strong .dfx-foot,
.dfx-root.dfx-glass-strong .dfx-term {
  background:
    var(--dfx-glass-glow-a),
    var(--dfx-glass-glow-b),
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-pane), transparent);
  border: .5px solid var(--dfx-glass-card-line);
  border-radius: 16px;
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    inset 0 0 0 .5px rgba(255, 255, 255, .34),
    var(--dfx-glass-shadow);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
}
/* Keep the status bar legible even at the most transparent setting. */
.dfx-root.dfx-glass-strong .dfx-foot {
  /* A shallow foot bar reads better than the 16px card radius (esp. bottom-left). */
  border-radius: 10px;
  background:
    var(--dfx-glass-glow-a),
    var(--dfx-glass-glow-b),
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-foot, var(--dfx-glass-pane)), transparent);
  color: var(--dsw-alias-label-secondary, #5b636d);
  font-weight: 500;
}
.dfx-root.dfx-glass-strong .dfx-foot-meta { font-weight: 500; }
/* Glass keeps its backdrop blur during directory transitions: pausing it
   briefly caused a visible background brightness/saturation flash. */
.dfx-root.dfx-glass-strong .dfx-foot-kb {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 36%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  color: var(--dsw-alias-label-secondary, #5b636d);
  font-weight: 500;
}
.dfx-root.dfx-glass-strong .dfx-foot-git,
.dfx-root.dfx-glass-strong .dfx-foot-git-count,
.dfx-root.dfx-glass-strong .dfx-foot-remote {
  color: var(--dsw-alias-label-secondary, #5b636d);
}
/* The header is one sheet: keep the address bar and toolbar flat inside it. */
.dfx-root.dfx-glass-strong .dfx-headcard {
  border-radius: 16px;
  /* The glass card creates a stacking context; keep its hover tips above the next sheet. */
  position: relative;
  z-index: 5;
}
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-bar,
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-toolbar {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
.dfx-root.dfx-glass-strong .dfx-headcard .dfx-bar {
  border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 9%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-toolbar {
  border-radius: 0 0 16px 16px;
}
/* Inner controls stay lighter than the sheet so hierarchy remains readable. */
.dfx-root.dfx-glass-strong .dfx-crumbs,
.dfx-root.dfx-glass-strong .dfx-search,
.dfx-root.dfx-glass-strong .dfx-viewswitch {
  background:
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 30%, transparent);
  border: .5px solid rgba(255, 255, 255, .55);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .72), 0 2px 8px rgba(15, 23, 42, .04);
}
/* Portaled menus and dialogs need the material repeated outside the root. */
.dfx-menu.dfx-menu--glass,
.dfx-root.dfx-glass-strong .dfx-menu,
.dfx-root.dfx-glass-strong .dfx-popup,
.dfx-root.dfx-glass-strong .dfx-overlay .dfx-dialog {
  --dfx-glass-blur: 28px;
  --dfx-glass-menu: 62%;
  --dfx-glass-sheen: linear-gradient(145deg, rgba(255, 255, 255, .34), rgba(255, 255, 255, .10) 48%, rgba(255, 255, 255, .02) 82%);
  --dfx-glass-edge: rgba(255, 255, 255, .88);
  --dfx-glass-card-line: rgba(255, 255, 255, .64);
  background:
    radial-gradient(120% 115% at 8% 0%, rgba(111, 157, 255, .18), transparent 58%),
    radial-gradient(110% 110% at 100% 100%, rgba(180, 149, 255, .14), transparent 60%),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  border: .5px solid var(--dfx-glass-card-line);
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    inset 0 0 0 .5px rgba(255, 255, 255, .30),
    0 30px 74px rgba(15, 23, 42, .20),
    0 8px 22px rgba(15, 23, 42, .08);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
}
html[data-ds-theme-source="dark"] .dfx-root.dfx-glass-strong {
  --dfx-glass-tint: 42%;
  --dfx-glass-pane: 46%;
  --dfx-glass-menu: 56%;
  --dfx-glass-sheen: linear-gradient(145deg, rgba(255, 255, 255, .10), rgba(255, 255, 255, .035) 48%, rgba(255, 255, 255, 0) 82%);
  --dfx-glass-glow-a: radial-gradient(120% 115% at 8% 0%, rgba(88, 130, 252, .16), transparent 58%);
  --dfx-glass-glow-b: radial-gradient(110% 110% at 100% 100%, rgba(158, 118, 248, .12), transparent 60%);
  --dfx-glass-edge: rgba(255, 255, 255, .18);
  --dfx-glass-card-line: rgba(255, 255, 255, .17);
  --dfx-glass-shadow: 0 28px 70px rgba(0, 0, 0, .48), 0 8px 22px rgba(0, 0, 0, .24);
}
html[data-ds-theme-source="dark"] .dfx-menu.dfx-menu--glass,
html[data-ds-theme-source="dark"] .dfx-root.dfx-glass-strong .dfx-menu,
html[data-ds-theme-source="dark"] .dfx-root.dfx-glass-strong .dfx-popup,
html[data-ds-theme-source="dark"] .dfx-root.dfx-glass-strong .dfx-overlay .dfx-dialog {
  --dfx-glass-menu: 56%;
  --dfx-glass-sheen: linear-gradient(145deg, rgba(255, 255, 255, .10), rgba(255, 255, 255, .035) 48%, rgba(255, 255, 255, 0) 82%);
  --dfx-glass-edge: rgba(255, 255, 255, .18);
  --dfx-glass-card-line: rgba(255, 255, 255, .17);
  background:
    radial-gradient(120% 115% at 8% 0%, rgba(88, 130, 252, .14), transparent 58%),
    radial-gradient(110% 110% at 100% 100%, rgba(158, 118, 248, .12), transparent 60%),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    inset 0 0 0 .5px rgba(255, 255, 255, .08),
    0 30px 74px rgba(0, 0, 0, .48),
    0 8px 22px rgba(0, 0, 0, .24);
}
/* Font style palettes: applied to normal and glass modes; portals included. */
body.dfx-font-ink :is(.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #142033;
  --dsw-alias-label-secondary: #33485f;
  --dsw-alias-label-tertiary: #5b6f84;
}
html[data-ds-theme-source="dark"] body.dfx-font-ink :is(.dfx-root:not(.dfx-theme-light), .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #eef4ff;
  --dsw-alias-label-secondary: #c4d2e6;
  --dsw-alias-label-tertiary: #98acc3;
}
body.dfx-font-ink .dfx-root.dfx-theme-dark {
  --dsw-alias-label-primary: #eef4ff;
  --dsw-alias-label-secondary: #c4d2e6;
  --dsw-alias-label-tertiary: #98acc3;
}
body.dfx-font-mono :is(.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #0b0e13;
  --dsw-alias-label-secondary: #232a34;
  --dsw-alias-label-tertiary: #4a5362;
}
html[data-ds-theme-source="dark"] body.dfx-font-mono :is(.dfx-root:not(.dfx-theme-light), .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #f4f5f7;
  --dsw-alias-label-secondary: #cdd2d9;
  --dsw-alias-label-tertiary: #9fa7b2;
}
body.dfx-font-mono .dfx-root.dfx-theme-dark {
  --dsw-alias-label-primary: #f4f5f7;
  --dsw-alias-label-secondary: #cdd2d9;
  --dsw-alias-label-tertiary: #9fa7b2;
}
body.dfx-font-warm :is(.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #25262b;
  --dsw-alias-label-secondary: #4c4d55;
  --dsw-alias-label-tertiary: #70717b;
}
html[data-ds-theme-source="dark"] body.dfx-font-warm :is(.dfx-root:not(.dfx-theme-light), .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #f2eee8;
  --dsw-alias-label-secondary: #cbc3b8;
  --dsw-alias-label-tertiary: #9b9288;
}
body.dfx-font-warm .dfx-root.dfx-theme-dark {
  --dsw-alias-label-primary: #f2eee8;
  --dsw-alias-label-secondary: #cbc3b8;
  --dsw-alias-label-tertiary: #9b9288;
}
body.dfx-font-sea :is(.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #254541;
  --dsw-alias-label-secondary: #45645f;
  --dsw-alias-label-tertiary: #6c8782;
}
html[data-ds-theme-source="dark"] body.dfx-font-sea :is(.dfx-root:not(.dfx-theme-light), .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #e5f4ef;
  --dsw-alias-label-secondary: #b8d3cc;
  --dsw-alias-label-tertiary: #8aaea5;
}
body.dfx-font-sea .dfx-root.dfx-theme-dark {
  --dsw-alias-label-primary: #e5f4ef;
  --dsw-alias-label-secondary: #b8d3cc;
  --dsw-alias-label-tertiary: #8aaea5;
}
body.dfx-font-plum :is(.dfx-root, .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #382b49;
  --dsw-alias-label-secondary: #574965;
  --dsw-alias-label-tertiary: #786a85;
}
html[data-ds-theme-source="dark"] body.dfx-font-plum :is(.dfx-root:not(.dfx-theme-light), .dfx-menu, .dfx-popup, .dfx-overlay .dfx-dialog, .dfx-glass-picker-pop, .dfx-term-text-pop, .dfx-term-hist) {
  --dsw-alias-label-primary: #f2eaf9;
  --dsw-alias-label-secondary: #cfc0de;
  --dsw-alias-label-tertiary: #a994bc;
}
body.dfx-font-plum .dfx-root.dfx-theme-dark {
  --dsw-alias-label-primary: #f2eaf9;
  --dsw-alias-label-secondary: #cfc0de;
  --dsw-alias-label-tertiary: #a994bc;
}
@media (prefers-reduced-transparency: reduce) {
  .dfx-root.dfx-glass-strong .dfx-headcard,
  .dfx-root.dfx-glass-strong .dfx-bar,
  .dfx-root.dfx-glass-strong .dfx-side,
  .dfx-root.dfx-glass-strong .dfx-listpane,
  .dfx-root.dfx-glass-strong .dfx-preview,
  .dfx-root.dfx-glass-strong .dfx-foot,
  .dfx-root.dfx-glass-strong .dfx-term,
  .dfx-menu.dfx-menu--glass,
  .dfx-root.dfx-glass-strong .dfx-menu,
  .dfx-root.dfx-glass-strong .dfx-popup,
  .dfx-root.dfx-glass-strong .dfx-overlay .dfx-dialog {
    background: var(--dsw-alias-bg-layer-1, #fff) !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
  }
}
/* ── terminal dock ─────────────────────────────────────────────────── */
.dfx-term.dfx-term--full {
  position: absolute; inset: 0; z-index: 60; height: auto !important; max-height: none; border-radius: 0;
}
.dfx-term {
  box-sizing: border-box;
  position: relative; display: flex; flex-direction: column; flex: 0 0 auto;
  border-top: 1px solid var(--dfx-rule, rgba(127, 127, 127, .13));
  background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-term-grip {
  position: absolute; top: -4px; left: 0; right: 0; height: 8px; cursor: row-resize;
}
.dfx-term-grip::after {
  content: ""; position: absolute; left: 50%; top: 2px; width: 34px; height: 3px; margin-left: -17px;
  border-radius: 999px; background: var(--dsw-alias-border-l2, rgba(0, 0, 0, .16));
}
.dfx-term-tabs {
  display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 10px; flex: 0 0 auto;
  border-bottom: 1px solid var(--dfx-rule, rgba(127, 127, 127, .13));
  background: rgba(127, 127, 127, .04);
}
.dfx-term-tabscroll {
  flex: 1 1 auto; min-width: 0; height: 100%; display: flex; align-items: center; gap: 6px;
  overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain;
  scrollbar-width: none; -ms-overflow-style: none;
}
.dfx-term-tabscroll::-webkit-scrollbar { display: none; }
.dfx-term-tabnav { display: none; flex: 0 0 auto; align-items: center; justify-content: center; width: 22px; height: 26px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: inherit; opacity: .62; cursor: pointer; }
.dfx-term-tabs--overflow .dfx-term-tabnav { display: inline-flex; }
.dfx-term-tabnav:hover:not(:disabled) { opacity: .9; background: rgba(127, 127, 127, .14); }
.dfx-term-tabnav:disabled { opacity: .25; cursor: default; }
.dfx-term-tabnav--prev svg { transform: rotate(90deg); }
.dfx-term-tabnav--next svg { transform: rotate(-90deg); }
.dfx-term-actions { flex: 0 0 auto; margin-left: auto; display: flex; align-items: center; gap: 6px; }
.dfx-term-tab {
  display: flex; align-items: center; gap: 8px; height: 30px; flex: 0 1 150px; min-width: 132px; max-width: 320px; padding: 0 5px 0 12px;
  border-radius: 8px; border: 1px solid transparent;
  font-size: 12px; color: inherit; opacity: .55; cursor: pointer; user-select: none;
}
.dfx-term-tab:hover { opacity: .8; background: rgba(127, 127, 127, .08); }
.dfx-term-tab--active { opacity: .95; background: var(--dsw-alias-bg-layer-1, #fff); border-color: var(--dfx-rule, rgba(127, 127, 127, .18)); }
.dfx-term-tabname { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-term-tabinput {
  width: 132px; height: 21px; padding: 0 5px; border-radius: 5px; outline: none;
  border: 1px solid var(--dfx-brand, #3b6cf6); background: transparent; color: inherit;
  font: inherit; font-size: 12px;
}
.dfx-term-tabclose {
  width: 18px; height: 18px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: 4px; background: transparent; color: inherit; opacity: .45; cursor: pointer;
}
.dfx-term-tabclose:hover { opacity: .9; background: rgba(127, 127, 127, .2); }
.dfx-term-tab--active .dfx-term-tabclose { opacity: .6; }
.dfx-term-hist-backdrop { position: fixed; inset: 0; z-index: 399; background: transparent; }
.dfx-term-hist {
  z-index: 400; display: flex; flex-direction: column; overflow: hidden; border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b);
  box-shadow: 0 22px 50px rgba(15, 23, 42, .24), 0 0 0 1px rgba(15, 23, 42, .08);
  font-size: 12px;
}
.dfx-term-hist.dfx-term-hist--glass {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 50%, transparent);
  border: 1px solid var(--dsw-alias-border-l1, rgba(15, 23, 42, .12));
  -webkit-backdrop-filter: blur(24px) saturate(1.25);
  backdrop-filter: blur(24px) saturate(1.25);
  box-shadow: 0 26px 60px rgba(15, 23, 42, .26);
}
.dfx-term-hist .hd {
  display: flex; align-items: center; gap: 7px; flex: 0 0 auto; padding: 9px 12px;
  font-size: 10.5px; letter-spacing: .08em; color: var(--dsw-alias-label-tertiary, #8b8f94);
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(15, 23, 42, .08));
}
.dfx-term-hist .hd .n {
  margin-left: auto; font: 10px ui-monospace, Menlo, monospace;
  letter-spacing: 0; color: var(--dsw-alias-label-tertiary, #8b8f94);
}
.dfx-term-hist .search {
  display: flex; align-items: center; gap: 7px; flex: 0 0 auto;
  margin: 8px 8px 4px; padding: 6px 9px; border-radius: 8px;
  background: rgba(127, 127, 127, .08); border: 1px solid rgba(127, 127, 127, .10);
  color: var(--dsw-alias-label-tertiary, #8b8f94);
}
.dfx-term-hist .search input {
  flex: 1 1 auto; min-width: 0; border: 0; outline: 0; background: transparent;
  color: var(--dsw-alias-label-primary, #1b1b1b); font: inherit; font-size: 11.5px;
}
.dfx-term-hist .list { overflow: auto; padding: 4px 5px 5px; display: flex; flex-direction: column; gap: 1px; }
.dfx-term-hist .item {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px;
  border: 0; border-radius: 7px; background: transparent; text-align: left; cursor: pointer; color: inherit;
}
.dfx-term-hist .item .ix {
  flex: 0 0 auto; min-width: 16px;
  font: 9.5px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-tertiary, #8b8f94);
}
.dfx-term-hist .item .cmd {
  flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: 11.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
}
.dfx-term-hist .item .badge {
  flex: 0 0 auto; padding: 1px 5px; border-radius: 4px; font-size: 9px; letter-spacing: .04em;
  color: var(--dfx-brand, #3b6cf6);
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--dfx-brand, #3b6cf6) 18%, transparent);
}
.dfx-term-hist .item .go { flex: 0 0 auto; opacity: 0; color: var(--dsw-alias-label-tertiary, #8b8f94); font-size: 10px; }
.dfx-term-hist .item:hover { background: rgba(127, 127, 127, .10); }
.dfx-term-hist .item.sel {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 10%, transparent);
  box-shadow: inset 2px 0 0 var(--dfx-brand, #3b6cf6);
}
.dfx-term-hist .item:hover .go, .dfx-term-hist .item.sel .go { opacity: .8; }
.dfx-term-hist .foot {
  display: flex; align-items: center; gap: 5px; flex: 0 0 auto; padding: 6px 11px;
  border-top: 1px solid rgba(127, 127, 127, .12); color: var(--dsw-alias-label-tertiary, #8b8f94);
  font-size: 9.5px;
}
.dfx-term-hist .foot .k {
  display: inline-flex; align-items: center; justify-content: center; min-width: 16px; height: 16px; padding: 0 4px;
  border: 1px solid rgba(127, 127, 127, .22); border-radius: 4px;
  font: 9px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-secondary, #5a616b);
}
.dfx-term-hist .foot span:not(.k) { margin-right: 6px; }
.dfx-term-hist .empty { padding: 12px 8px; text-align: center; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8b8f94); }
.dfx-term-hide {
  width: 26px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: 6px; background: transparent; color: inherit; opacity: .55; cursor: pointer;
}
.dfx-term-hide:hover { opacity: .9; background: rgba(127, 127, 127, .14); }
.dfx-term-new {
  width: 26px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: 6px; background: transparent; color: inherit; opacity: .55; cursor: pointer;
}
.dfx-term-new:hover { opacity: .9; background: rgba(127, 127, 127, .14); }
.dfx-term-spacer { flex: 1 1 auto; }
/* terminal text colour picker */
.dfx-term-text-ctl { display: inline-flex; align-items: center; }
.dfx-term-text-trigger {
  display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 9px;
  border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1, rgba(15,23,42,.12));
  background: var(--dsw-alias-bg-layer-1, #fff); cursor: pointer; color: var(--dsw-alias-label-secondary, #5a616b);
  font-size: 11.5px;
}
.dfx-root.dfx-glass-strong .dfx-term-text-trigger {
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 5%, transparent);
  border-color: transparent;
  box-shadow: inset 0 0 0 1px var(--dfx-glass-hair);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
.dfx-term-text-trigger .nm { max-width: 168px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-term-text-trigger .caret { font-size: 9px; opacity: .6; }
.dfx-term-text-mini { display: grid; grid-template-columns: repeat(8, 6px); grid-auto-rows: 6px; gap: 2px; }
.dfx-term-text-mini i { border-radius: 1.5px; display: block; }
.dfx-term-text-backdrop { position: fixed; inset: 0; z-index: 399; background: transparent; }
.dfx-term-text-pop {
  z-index: 400; padding: 6px; border-radius: 13px; max-height: 392px; overflow: auto;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 24px 56px rgba(15, 23, 42, .26), 0 0 0 1px rgba(15, 23, 42, .08);
}
.dfx-term-text-pop--glass {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 50%, transparent);
  -webkit-backdrop-filter: blur(24px) saturate(1.25);
  backdrop-filter: blur(24px) saturate(1.25);
  box-shadow: 0 26px 60px rgba(15, 23, 42, .26), inset 0 0 0 1px var(--dsw-alias-border-l1, rgba(15, 23, 42, .12));
}
.dfx-term-text-item {
  display: grid; grid-template-columns: 132px 24px minmax(0, 1fr); align-items: center; gap: 8px;
  width: 100%; padding: 5px 6px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; text-align: left;
}
.dfx-term-text-item:hover { background: rgba(127, 127, 127, .10); }
.dfx-term-text-item.is-on { background: rgba(59, 108, 246, .12); box-shadow: inset 0 0 0 1px rgba(59, 108, 246, .38); }
.dfx-term-text-grid { display: grid; grid-template-columns: repeat(8, 14px); grid-auto-rows: 14px; gap: 2px; }
.dfx-term-text-grid i { border-radius: 3px; display: block; }
.dfx-term-text-item .idx { font: 10px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-term-text-item .txt b { display: block; font-size: 11.5px; font-weight: 500; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-term-text-item .txt small { display: block; font-size: 10px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
@media (prefers-color-scheme: dark) {
  .dfx-term-text-item .txt b { color: inherit; }
}
/* terminal colour scheme picker */
.dfx-term-schemes { display: flex; flex-wrap: nowrap; gap: 4px; justify-content: flex-end; align-items: center; max-width: 470px; }
.dfx-term-scheme {
  width: 31px; height: 24px; padding: 0; border: 1px solid var(--dsw-alias-border-l1, rgba(15,23,42,.14));
  border-radius: 7px; background: transparent; cursor: pointer; overflow: hidden; flex: 0 0 auto;
}
.dfx-term-scheme .sw { height: 100%; display: flex; align-items: center; justify-content: center; gap: 2px; }
.dfx-term-scheme .sw i { width: 5px; height: 5px; border-radius: 50%; display: block; }
.dfx-term-schemes .cur { margin-left: 8px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f97a1); white-space: nowrap; }
.dfx-term-scheme .nm { font-size: 8px; line-height: 1.1; padding: 3px 2px; color: var(--dsw-alias-label-secondary, #5a616b); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dfx-term-scheme.is-on { border-color: var(--dfx-brand, #3b6cf6); box-shadow: 0 0 0 1px var(--dfx-brand, #3b6cf6); }
/* terminal beautification: padding / radius / minimal tab bar */
.dfx-term--full { border-radius: 0 !important; }

.dfx-term-tabs--off { height: 30px; background: transparent; border-bottom: 0; }
.dfx-term-tabs--off .dfx-term-spacer { flex: 1; }
.dfx-term-body { flex: 1 1 auto; min-height: 0; padding: 11px 10px 12px; overflow: hidden; }
.dfx-term-body .xterm { height: 100%; }
.dfx-term-view { height: 100%; }
.dfx-term-fail { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; height: 100%; font-size: 12.5px; color: inherit; opacity: .75; text-align: center; }
.dfx-term-fail-hint { font-size: 11.5px; opacity: .7; max-width: 420px; }
.dfx-term-fail .dfx-btn { margin-top: 4px; }
.dfx-term .dfx-navbtn { color: inherit; opacity: .7; }
.dfx-term .dfx-navbtn:hover { opacity: 1; }
.dfx-term .dfx-navbtn--active { opacity: 1; }
.dfx-term .xterm-viewport {
  background: transparent !important;
  overflow-y: auto !important;
}
.dfx-term .xterm-scrollbar { display: none !important; }
.dfx-root svg { display: block; flex: 0 0 auto; }
.dfx-rows--in, .dfx-head--in, .dfx-opt-sample--in { animation: dfx-nav-in 340ms cubic-bezier(.25, .8, .25, 1) both; }
.dfx-rows--out, .dfx-head--out, .dfx-opt-sample--out { animation: dfx-nav-out 340ms cubic-bezier(.25, .8, .25, 1) both; }
.dfx-rows--neutral, .dfx-head--neutral, .dfx-opt-sample--neutral { animation: dfx-nav-fade 180ms ease-out both; }
.dfx-rows--fade, .dfx-head--fade, .dfx-opt-sample--fade { animation: dfx-nav-fade 260ms ease-out both; }
.dfx-rows--zoom, .dfx-head--zoom, .dfx-opt-sample--zoom { animation: dfx-nav-zoom 300ms cubic-bezier(.2, .8, .3, 1) both; }
.dfx-rows--rise, .dfx-head--rise, .dfx-opt-sample--rise { animation: dfx-nav-rise 320ms cubic-bezier(.2, .8, .3, 1) both; }
.dfx-rows--bounce, .dfx-head--bounce, .dfx-opt-sample--bounce { animation: dfx-nav-bounce 520ms cubic-bezier(.16, 1.3, .3, 1) both; }
.dfx-rows--flip2d, .dfx-head--flip2d, .dfx-opt-sample--flip2d {
  transform-origin: 0 50%;
  will-change: clip-path, opacity, transform;
  animation: dfx-nav-flip2d 380ms cubic-bezier(.22, .68, .25, 1) both;
}
.dfx-rows--flip, .dfx-head--flip, .dfx-opt-sample--flip {
  transform-origin: 0 50%;
  backface-visibility: hidden;
  will-change: transform, opacity;
  animation: dfx-nav-flip 420ms cubic-bezier(.22, .68, .25, 1) both;
}
@keyframes dfx-nav-zoom {
  0% { opacity: 0; transform: scale(.9); }
  45% { opacity: 1; }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes dfx-nav-rise {
  0% { opacity: 0; transform: translate3d(0, 26px, 0); }
  45% { opacity: 1; }
  100% { opacity: 1; transform: translate3d(0, 0, 0); }
}
@keyframes dfx-nav-bounce {
  0% { opacity: 0; transform: translate3d(58px, 0, 0) scale(.95); }
  40% { opacity: 1; }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes dfx-nav-in {
  0% { opacity: 0; transform: translate3d(60px, 0, 0) scale(.972); }
  45% { opacity: 1; }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes dfx-nav-out {
  0% { opacity: 0; transform: translate3d(-60px, 0, 0) scale(.972); }
  45% { opacity: 1; }
  100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
}
@keyframes dfx-nav-flip2d {
  0% {
    opacity: .55;
    clip-path: polygon(0 0, 0 0, 0 100%, 0 100%);
    transform: translateX(-6px) skewY(-1.4deg);
  }
  60% { opacity: 1; }
  100% {
    opacity: 1;
    clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%);
    transform: translateX(0) skewY(0deg);
  }
}
@keyframes dfx-nav-flip {
  0% { opacity: .35; transform: perspective(1200px) rotateY(-58deg); }
  65% { opacity: 1; }
  100% { opacity: 1; transform: perspective(1200px) rotateY(0deg); }
}
@keyframes dfx-nav-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .dfx-rows--in, .dfx-rows--out, .dfx-rows--neutral, .dfx-rows--fade,
  .dfx-rows--zoom, .dfx-rows--rise, .dfx-rows--bounce, .dfx-rows--flip, .dfx-rows--flip2d,
  .dfx-head--in, .dfx-head--out, .dfx-head--neutral, .dfx-head--fade,
  .dfx-head--zoom, .dfx-head--rise, .dfx-head--bounce, .dfx-head--flip, .dfx-head--flip2d,
  .dfx-opt-sample--in, .dfx-opt-sample--out, .dfx-opt-sample--fade,
  .dfx-opt-sample--zoom, .dfx-opt-sample--rise, .dfx-opt-sample--bounce { animation: none; }
}
.dfx-toolbar-sep { width: 1px; height: 15px; margin: 0 6px; background: var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); flex: 0 0 auto; }
/* The shared tooltip is a top-layer popover owned by installTooltipEnhancer.
   A ::after pseudo-element is always clipped by overflow:hidden sidebars,
   settings cards and dialogs, so it must not be used for hints. */
.dfx-tip-pop {
  position: fixed; inset: auto; left: 0; top: 0; margin: 0;
  padding: 5px 8px; border-radius: 6px; white-space: nowrap;
  font-family: inherit;
  font-size: 11px; line-height: 1.2; font-weight: 500;
  color: var(--dsw-alias-label-primary, #1b1b1b);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 94%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  box-shadow: 0 6px 18px rgba(15, 23, 42, .16), 0 1px 3px rgba(15, 23, 42, .08);
  -webkit-backdrop-filter: blur(14px) saturate(1.3);
  backdrop-filter: blur(14px) saturate(1.3);
  pointer-events: none;
}
html[data-ds-theme-source="dark"] .dfx-tip-pop { box-shadow: 0 6px 18px rgba(0, 0, 0, .42), 0 1px 3px rgba(0, 0, 0, .24); }
.dfx-popup { min-width: 190px; }
.dfx-body { display: flex; flex: 1 1 auto; min-height: 0; }
.dfx-listpane { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; position: relative; container-type: inline-size; --dfx-scroll-gutter: 0px; }
/* Access sidebar: 常用 / 收藏 / 工作区 */
.dfx-side {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-height: 0;
  background: linear-gradient(180deg, color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f6f7f9) 72%, var(--dsw-alias-bg-layer-1, #fff)) 0%, var(--dsw-alias-bg-layer-1, #fff) 46%);
  border-right: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
}
/* One scrollbar for every panel surface: the same solid thumb colour so the
   sidebar, file list and previews never look like two different skins. */
/* One thin scrollbar for every panel surface, darker while the pointer is over
   the surface. The standard properties are used because Chromium ignores the
   ::-webkit-scrollbar hover chain once they are set; :hover on the element is
   the reliable trigger. */
.dfx-side-scroll, .dfx-rows, .dfx-preview-body, .dfx-quick-body, .dfx-quick-scroll,
.dfx-tablewrap, .dfx-menu, .dfx-opt-body, .dfx-editor textarea {
  scrollbar-width: thin;
  scrollbar-color: #dfe3e8 transparent;
}
.dfx-side-scroll:hover, .dfx-rows:hover, .dfx-preview-body:hover, .dfx-quick-body:hover,
.dfx-quick-scroll:hover, .dfx-tablewrap:hover, .dfx-menu:hover, .dfx-opt-body:hover,
.dfx-editor textarea:hover {
  scrollbar-color: #d3d8df transparent;
}
.dfx-side-scroll { flex: 1 1 auto; overflow-y: auto; overflow-x: hidden; padding: 12px 10px 20px; }
.dfx-side-group {
  display: flex; align-items: center; gap: 8px; min-width: 0;
  margin: 15px 0 5px; padding: 11px 10px 0;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .08));
  font-size: 10.5px; letter-spacing: .07em; color: var(--dsw-alias-label-tertiary, #8f8f8f);
}
.dfx-side-group:first-child { margin-top: 3px; padding-top: 0; border-top: 0; }

.dfx-side-item {
  position: relative;
  display: flex; align-items: center; gap: 10px; min-width: 0; height: 36px;
  padding: 0 10px; border-radius: 10px; cursor: pointer; user-select: none;
  font-size: 13.5px; color: var(--dsw-alias-label-secondary, #5c5c5c);
  transition: background .13s ease, color .13s ease, box-shadow .13s ease;
}
.dfx-side-item:hover { background: rgba(127, 127, 127, .085); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-side-item:active { background: rgba(127, 127, 127, .13); }
.dfx-side-item:focus-visible { outline: 2px solid var(--dsw-alias-border-brand, #3b6cf6); outline-offset: -2px; }
.dfx-side-item--on {
  color: var(--dfx-brand); font-weight: 600;
  background: color-mix(in srgb, var(--dfx-brand) 9%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand) 12%, transparent);
}
.dfx-side-item--on:hover { background: color-mix(in srgb, var(--dfx-brand) 12%, transparent); }

.dfx-side-icon {
  width: 24px; height: 24px; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  border-radius: 7px;
  color: var(--dsw-alias-label-secondary, #5c5c5c);
  background: var(--dsw-alias-bg-layer-3, rgba(127, 127, 127, .075));
}
.dfx-side-icon svg { width: 15px; height: 15px; }
.dfx-side-icon--tinted { background: color-mix(in srgb, currentColor 12%, transparent); }
.dfx-side-item--on .dfx-side-icon { color: var(--dfx-brand); }
.dfx-side-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-side-empty { padding: 6px 10px 8px; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, #8f8f8f); }

/* Glass sidebar: keep the content readable over the frosted pane. */
.dfx-root.dfx-glass-strong .dfx-side-group {
  border-top-color: var(--dfx-glass-hair, rgba(255, 255, 255, .4));
  color: color-mix(in srgb, var(--dsw-alias-label-secondary, #5c5c5c) 70%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-side-item:hover {
  background: rgba(255, 255, 255, .22);
}
.dfx-root.dfx-glass-strong .dfx-side-item--on {
  background: color-mix(in srgb, var(--dfx-brand) 14%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand) 20%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-side-icon {
  background: rgba(255, 255, 255, .26);
}
.dfx-root.dfx-glass-strong .dfx-side-icon--tinted {
  background: color-mix(in srgb, currentColor 16%, transparent);
}
.dfx-side-resizer { position: absolute; top: 0; right: -1px; width: 7px; height: 100%; cursor: col-resize; z-index: 8; background: transparent; }
.dfx-side-resizer::after {
  content: ""; position: absolute; top: 6px; bottom: 6px; left: 50%; width: 2px; margin-left: -1px;
  border-radius: 999px; background: transparent; transition: background .12s ease;
}
.dfx-side-resizer:hover::after, .dfx-side-resizer:active::after { background: color-mix(in srgb, var(--dfx-brand) 65%, transparent); }
.dfx-side-menu { position: fixed; z-index: 40; }
/* The sidebar menu places its glyphs directly in the row (no icon wrapper). */
.dfx-side-menu.dfx-rowmenu .dfx-menu-item > svg {
  width: 18px; height: 18px; flex: 0 0 auto; opacity: .72;
}
.dfx-side-menu.dfx-rowmenu .dfx-menu-item--danger > svg { opacity: 1; }
.dfx-menu-item--danger { color: var(--dsw-alias-label-danger, #c0392b); }

.dfx-head {
  display: grid;
  grid-template-columns: minmax(140px, var(--dfx-col-name)) minmax(56px, var(--dfx-col-type)) minmax(48px, var(--dfx-col-size)) minmax(72px, var(--dfx-col-mtime)) minmax(110px, var(--dfx-col-birthtime)) minmax(110px, var(--dfx-col-atime));
  align-items: center; gap: 12px;
  height: 26px; padding: 0 calc(14px + var(--dfx-scroll-gutter, 0px)) 0 14px; flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 12px; letter-spacing: .025em;
  box-shadow: inset 0 -1px 0 var(--dfx-rule, rgba(127, 127, 127, .13));
}
/* Narrow list panes keep the core four columns; created/accessed show when there is room. */
@container (max-width: 720px) {
  .dfx-listpane .dfx-head {
    grid-template-columns: minmax(140px, var(--dfx-col-name)) minmax(56px, var(--dfx-col-type)) minmax(48px, var(--dfx-col-size)) minmax(72px, var(--dfx-col-mtime));
  }
  .dfx-listpane .dfx-row:not(.dfx-row--grouped) {
    grid-template-columns: minmax(140px, var(--dfx-col-name)) minmax(56px, var(--dfx-col-type)) minmax(48px, var(--dfx-col-size)) minmax(72px, var(--dfx-col-mtime));
  }
  .dfx-head > :nth-child(5), .dfx-head > :nth-child(6),
  .dfx-row:not(.dfx-row--grouped) > :nth-child(5),
  .dfx-row:not(.dfx-row--grouped) > :nth-child(6) { display: none; }
}
.dfx-headcell { position: relative; }
.dfx-col-resizer {
  position: absolute; top: 50%; right: -8px; width: 12px; height: 26px; margin: 0;
  transform: translateY(-50%);
  border: 0; background: transparent; cursor: col-resize; padding: 0;
  display: flex; align-items: center; justify-content: center; touch-action: none;
}
.dfx-col-resizer::after {
  content: ""; width: 1px; height: 13px; border-radius: 1px;
  background: var(--dsw-alias-border-l2, rgba(0, 0, 0, .14));
  transition: background-color .12s ease, height .12s ease;
}
.dfx-col-resizer:hover::after,
.dfx-col-resizer--active::after {
  height: 20px; background: var(--dfx-brand);
}
.dfx-col-resizer:focus-visible { outline: 2px solid var(--dfx-brand); outline-offset: 0; border-radius: 3px; }
.dfx-listpane--resizing, .dfx-listpane--resizing * { cursor: col-resize !important; user-select: none !important; }
.dfx-headcell {
  display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; padding: 0;
  font: inherit; color: inherit; cursor: pointer; text-align: left;
}
.dfx-headcell:hover { color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-headcell--static { cursor: default; }
.dfx-headcell--static:hover { color: inherit; }
.dfx-rows { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 6px 0 10px; outline: none;
  /* the reserve keeps a scrollbar from re-flowing the grid mid-animation */
  scrollbar-gutter: stable; contain: layout paint style; }
.dfx-rows--grid, .dfx-rows--grouped { scrollbar-gutter: stable both-edges; }
/* ── grouped view: type sections, each with its own accent colour ──────── */
.dfx-groupsum {
  display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
  margin: 6px 14px 8px; min-height: 26px;
}
.dfx-kindtag {
  display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px;
  border: 1px solid transparent; border-radius: 8px; cursor: pointer; font: inherit;
  font-size: 12px; font-weight: 500;
  background: color-mix(in srgb, var(--dfx-kind) 11%, transparent);
  color: color-mix(in srgb, var(--dfx-kind) 78%, #1b1b1b);
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.dfx-kindtag:hover { background: color-mix(in srgb, var(--dfx-kind) 18%, transparent); }
.dfx-kindtag--on {
  background: color-mix(in srgb, var(--dfx-kind) 20%, transparent);
  border-color: var(--dfx-kind); font-weight: 600;
}
.dfx-kindtag--dim { opacity: .55; }
.dfx-kindtag b { font-weight: 600; font-variant-numeric: tabular-nums; opacity: .85; }
.dfx-kindtag--on b { opacity: 1; }
.dfx-kindtag--all { background: #f1f3f6; color: #5b636d; }
.dfx-kindtag--all:hover { background: #e8ebef; }
.dfx-kindtag--all.dfx-kindtag--on {
  background: rgba(59, 108, 246, .12); color: var(--dsw-alias-label-brand, #3158cf);
  border-color: color-mix(in srgb, #3b6cf6 55%, transparent);
}
.dfx-kindtag--all.dfx-kindtag--on b { opacity: 1; }
.dfx-groupsum-note {
  margin-left: auto; font-size: 11px; color: var(--dsw-alias-label-tertiary, #98a0a8);
  display: inline-flex; align-items: center; gap: 8px;
}
.dfx-groupsum-clear {
  border: 0; background: transparent; padding: 0; font: inherit; font-size: 11px;
  font-weight: 500; color: var(--dsw-alias-label-brand, #3b6cf6); cursor: pointer;
}
.dfx-groupsum-clear:hover { text-decoration: underline; }
.dfx-group {
  display: block; margin: 0 14px 10px; overflow: hidden;
  --dfx-group-inset: 15px;
  border: 1px solid var(--dfx-rule, rgba(127, 127, 127, .14)); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 1px 2px rgba(16, 32, 64, .04);
}
/* Each style sets --dfx-group-inset to body padding + row padding + row border,
   so the parent's icon lands exactly above the children's icons. */
.dfx-group-head {
  display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px 0 var(--dfx-group-inset, 15px);
  cursor: pointer; user-select: none; list-style: none;
  background: var(--dfx-kind-soft);
  box-shadow: inset 0 -1px 0 var(--dfx-rule, rgba(127, 127, 127, .1));
}
.dfx-group-head::-webkit-details-marker { display: none; }
.dfx-group-head::marker { content: ""; }
.dfx-group-head:hover { background: var(--dfx-kind-tint); }
.dfx-group-icon {
  display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
  width: 16px; height: 16px; color: var(--dfx-kind);
}
/* the label carries the hierarchy: no tile behind the parent icon */
.dfx-group-label { font-size: 13.5px; font-weight: 650; letter-spacing: .008em; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-group-count {
  padding: 0 2px; font-size: 11px; line-height: 16px; font-weight: 600;
  color: var(--dfx-kind); background: transparent;
  font-variant-numeric: tabular-nums;
}
.dfx-group-tail { margin-left: auto; display: inline-flex; align-items: center; gap: 10px; }
.dfx-group-total { font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f8f8f); font-variant-numeric: tabular-nums; }
.dfx-group-pct { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #b0b4ba); font-variant-numeric: tabular-nums; }
.dfx-group-caret { display: inline-flex; color: var(--dsw-alias-label-tertiary, #8f8f8f); transition: transform 140ms ease; }
.dfx-group:not([open]) .dfx-group-caret { transform: rotate(-90deg); }
.dfx-group-body { padding: 5px 7px 7px; }
.dfx-group .dfx-row--grouped { grid-template-columns: minmax(0, 1fr) 84px 132px; gap: 10px; height: 30px; padding: 0 8px; border-radius: 7px; }
.dfx-group .dfx-row--grouped:hover { background: var(--dfx-kind-soft); }
.dfx-group .dfx-row--grouped .dfx-name-icon { color: var(--dfx-kind); }
.dfx-group .dfx-cell { font-size: 12px; }

/* ── grid: compact chips wrapped under each type ───────────────────────── */
.dfx-group--grid { --dfx-group-inset: 21px; }
.dfx-group--grid .dfx-group-body {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 6px; padding: 6px 10px 8px;
}
.dfx-rows .dfx-group--grid .dfx-row--grouped {
  height: 36px; padding: 0 10px; grid-template-columns: minmax(0, 1fr) auto;
  border: 1px solid var(--dfx-rule, rgba(127, 127, 127, .14)); border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-rows .dfx-group--grid .dfx-row--grouped .dfx-cell + .dfx-cell { display: none; }
.dfx-rows .dfx-group--grid .dfx-row--grouped .dfx-cell { font-size: 11px; }
.dfx-tile > .dfx-git { position: absolute; top: 8px; right: 8px; margin: 0; box-shadow: 0 0 0 2px var(--dsw-alias-bg-layer-1, #fff); }
.dfx-git {
  flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  min-width: 14px; height: 14px; padding: 0 3.5px; margin-left: 5px; border-radius: 4px;
  vertical-align: middle; position: relative; top: -1px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9px; font-weight: 650; line-height: 1;
  letter-spacing: .02em; color: #565d68; background: rgba(107, 114, 128, .18);
}
.dfx-git--M { color: #8a5300; background: rgba(210, 154, 22, .22); }
.dfx-git--A { color: #565d68; background: rgba(107, 114, 128, .18); }
.dfx-git--dir { color: #565d68; background: rgba(107, 114, 128, .18); }
.dfx-git--R { color: #1d4ed8; background: rgba(59, 130, 246, .18); }
.dfx-git--untracked { color: #187232; background: rgba(47, 158, 68, .18); }
.dfx-git--D { color: #b02424; background: rgba(224, 49, 49, .18); }
.dfx-git--conflict { color: #b02424; background: rgba(224, 49, 49, .18); }
.dfx-foot-gitstats { display: inline-flex; align-items: center; gap: 4px; margin-right: 6px; }
.dfx-foot-gitstats .dfx-git { height: 16px; min-width: 16px; padding: 0 4px; font-size: 9.5px; position: static; top: auto; vertical-align: baseline; }
.dfx-upload { display: flex; align-items: center; gap: 8px; padding: 4px 12px; font-size: 12px; color: var(--dsw-alias-label-secondary, #6b6b6b); }
.dfx-upload-bar { flex: 1 1 auto; height: 3px; border-radius: 2px; background: rgba(127, 127, 127, .2); overflow: hidden; }
.dfx-upload-fill { height: 100%; background: #5b5bd6; transition: width 120ms linear; }
.dfx-editor-conflict {
  display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 8px 10px;
  border-radius: 8px; font-size: 12px;
  color: var(--dsw-alias-label-warning, #8a5a00);
  background: rgba(214, 136, 0, .1);
  border: 1px solid var(--dsw-alias-border-warning, rgba(214, 136, 0, .4));
}
.dfx-editor { display: flex; flex-direction: column; gap: 6px; height: 100%; }
.dfx-editor-body { display: flex; flex: 1 1 auto; min-height: 240px; min-width: 0; }
.dfx-editor-body--json {
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); border-radius: 10px; overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-editor-gutter {
  flex: 0 0 auto; width: 46px; overflow: hidden; padding: 10px 8px 10px 0; text-align: right;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.6;
  color: var(--dsw-alias-label-tertiary, #8f8f8f); background: var(--dsw-alias-bg-layer-2, #f7f8fa);
  border-right: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); user-select: none;
}
.dfx-json-edit--wrap { white-space: pre-wrap; overflow-wrap: anywhere; overflow-x: hidden; }
.dfx-json-edit {
  flex: 1 1 auto; margin: 0; padding: 10px 12px; overflow: auto; outline: none;
  white-space: pre; tab-size: 2;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.6;
  color: var(--dsw-alias-label-primary, #1b1b1b);
}
.dfx-json-lit { color: #8250df; }
.dfx-editor-body { display: flex; flex: 1 1 auto; min-height: 240px; min-width: 0; }
.dfx-editor-body--json {
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); border-radius: 10px; overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-editor-gutter {
  flex: 0 0 auto; width: 46px; overflow: hidden; padding: 10px 8px 10px 0; text-align: right;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.6;
  color: var(--dsw-alias-label-tertiary, #8f8f8f); background: var(--dsw-alias-bg-layer-2, #f7f8fa);
  border-right: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); user-select: none;
}
.dfx-editor-body--json textarea { border: 0; border-radius: 0; }
.dfx-editor textarea {
  flex: 1 1 auto; min-height: 240px; resize: none; width: 100%;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.6;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); border-radius: 10px;
  padding: 10px 12px; background: var(--dsw-alias-bg-layer-1, #fff); color: inherit;
  outline: none; tab-size: 4;
}
.dfx-editor-bar {
  display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 2px;
  font-size: 12px; color: var(--dsw-alias-label-tertiary, #8f8f8f);
  flex-wrap: nowrap; white-space: nowrap; overflow: hidden;
}
.dfx-editor-state { font-weight: 500; flex: 0 0 auto; }
.dfx-editor-stat { font-variant-numeric: tabular-nums; flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; }
.dfx-editor-bar .dfx-kbd { flex: 0 0 auto; }
.dfx-editor-bar .dfx-pill { flex: 0 0 auto; }
/* a narrow pane keeps the two actions readable instead of wrapping every word */
.dfx-editor-bar .dfx-dirty, .dfx-editor-bar .dfx-meta-sep { flex: 0 0 auto; }
.dfx-kbd {
  display: inline-flex; align-items: center; height: 18px; padding: 0 5px;
  border-radius: 4px; font-size: 11px; line-height: 1;
  color: var(--dsw-alias-label-secondary, #6b6b6b);
  background: rgba(127, 127, 127, .12);
}

.dfx-dirty { width: 6px; height: 6px; border-radius: 50%; background: #d29a16; }
.dfx-row {
  display: grid; grid-template-columns: minmax(0, 1fr) 92px 148px; align-items: center; gap: 12px;
  height: 30px; padding: 0 14px; cursor: pointer; user-select: none;
  transition: background-color 120ms ease;
  contain: layout paint style;
}
.dfx-row:hover { background: rgba(127, 127, 127, .13); }
.dfx-row:hover .dfx-name-text--dim { color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-row--sel, .dfx-row--sel:hover { background: var(--dsw-alias-bg-brand-weak, rgba(64, 110, 255, .12)); }
.dfx-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dfx-name-icon { flex: 0 0 auto; display: inline-flex; color: var(--dsw-alias-label-tertiary, #8b8b8b); }
.dfx-name-icon--folder { color: var(--dsw-alias-label-brand, #4b7bec); }
.dfx-name-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-row .dfx-name-text { font-size: 13.5px; font-weight: 400; letter-spacing: .002em; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-name-text--dim { color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-cell { color: var(--dsw-alias-label-secondary, #6f6f6f); font-size: 12.5px; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-empty { padding: 28px 16px; color: var(--dsw-alias-label-tertiary, #8f8f8f); text-align: center; line-height: 1.7; }
.dfx-notice { margin: 14px; padding: 12px 14px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2, #f7f7f7); border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-notice--error { border-color: var(--dsw-alias-border-danger, rgba(220, 60, 60, .35)); color: var(--dsw-alias-label-danger, #c0392b); }
.dfx-access-guide { display: flex; gap: 14px; align-items: flex-start; width: min(620px, calc(100% - 36px)); box-sizing: border-box; margin: 26px auto; padding: 20px 22px; border-radius: 14px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16, 24, 40, .10)), 0 8px 24px rgba(15, 23, 42, .07); }
.dfx-access-guide-icon { flex: 0 0 auto; display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 11px; color: var(--dfx-brand, #3b6cf6); background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 12%, transparent); }
.dfx-access-guide-copy { min-width: 0; }
.dfx-access-guide-title { font-size: 14px; font-weight: 650; line-height: 1.35; }
.dfx-access-guide-desc { margin: 6px 0 0; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-access-guide-hint { margin: 4px 0 0; font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-access-guide-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.dfx-access-control { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.dfx-access-error { max-width: 260px; text-align: right; font-size: 11px; line-height: 1.4; color: var(--dsw-alias-label-danger, #c0392b); }
.dfx-preview { display: flex; flex-direction: column; flex: 0 0 auto; width: 42%; min-width: 260px; max-width: 620px; min-height: 0; border-left: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); background: var(--dsw-alias-bg-layer-2, #fbfbfb); }
.dfx-preview-head {
  display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px;
  flex: 0 0 auto; border-bottom: 1px solid var(--dfx-rule, rgba(127, 127, 127, .12));
}
.dfx-preview-title { flex: 1 1 auto; min-width: 0; font-weight: 600; font-size: 13.5px; letter-spacing: -.005em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* one line: size · date · mime, with the edit action pinned to the right edge */
.dfx-preview-meta {
  display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 12px;
  flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 12px;
  border-bottom: 1px solid var(--dfx-rule, rgba(127, 127, 127, .1));
  white-space: nowrap; overflow: hidden;
}
.dfx-meta-item { font-variant-numeric: tabular-nums; }
.dfx-meta-item--mime { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.dfx-meta-sep { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .45; flex: 0 0 auto; }
.dfx-preview-meta .dfx-pill { margin-left: auto; height: 24px; padding: 0 9px; flex: 0 0 auto; white-space: nowrap; }
.dfx-meta-empty { flex: 1 1 auto; }
.dfx-preview-body { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 10px 12px 12px; }
.dfx-preview-body--image { display: flex; }
.dfx-preview-body--image > .dfx-image { margin: auto; }
.dfx-pre { margin: 0; padding: 10px 12px; border-radius: 10px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-image { display: block; max-width: 100%; box-sizing: border-box; border-radius: 10px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); }
.dfx-md { font-size: 13px; line-height: 1.65; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-md-h { margin: 12px 0 6px; font-size: 14px; font-weight: 600; line-height: 1.4; }
.dfx-md-h:first-child { margin-top: 2px; }
.dfx-md-p { margin: 6px 0; }
.dfx-md-list { margin: 6px 0; padding-left: 18px; }
.dfx-md-list li { margin: 2px 0; }
.dfx-md-quote {
  margin: 8px 0; padding: 4px 10px; border-left: 3px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, .14));
  color: var(--dsw-alias-label-secondary, #5c5c5c);
}
.dfx-md-code {
  padding: 1px 5px; border-radius: 5px; font-size: 12px;
  background: var(--dsw-alias-bg-layer-2, #f4f4f4); font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.dfx-md-pre { margin: 0; }
.dfx-md-fence { position: relative; margin: 8px 0; }
.dfx-md-lang {
  position: absolute; top: 5px; right: 9px; font-size: 10px; letter-spacing: .05em;
  text-transform: uppercase; color: var(--dsw-alias-label-tertiary, #8f8f8f); pointer-events: none;
}
.dfx-md-table { margin: 8px 0; }
.dfx-md-table .dfx-table td { white-space: normal; }
.dfx-md-html { margin: 8px 0; overflow-x: auto; }
.dfx-md-html h1, .dfx-md-html h2, .dfx-md-html h3, .dfx-md-html h4 { margin: 4px 0; font-size: 15px; line-height: 1.4; }
.dfx-md-html p { margin: 6px 0; }
.dfx-md-html img { max-width: 100%; height: auto; vertical-align: middle; }
.dfx-md-html table { border-collapse: collapse; width: 100%; font-size: 11.5px; }
.dfx-md-html th, .dfx-md-html td { border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); padding: 6px 8px; text-align: center; vertical-align: middle; }
.dfx-md-html sub { font-size: 10.5px; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-md-html a { color: var(--dfx-brand, #3b6cf6); text-decoration: none; }
.dfx-md-html hr { border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); }
.dfx-md-task { list-style: none; margin-left: -16px; display: flex; align-items: baseline; gap: 6px; }
.dfx-md-check {
  flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  width: 12px; height: 12px; border-radius: 3px; font-size: 9px; line-height: 1;
  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, .28)); color: #fff;
}
.dfx-md-check--on { background: var(--dfx-brand, #3b6cf6); border-color: var(--dfx-brand, #3b6cf6); }
.dfx-md-hr { border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); margin: 12px 0; }
.dfx-md-img { display: block; max-width: 100%; margin: 8px 0; border-radius: 8px; }
.dfx-notice--warn { border-color: var(--dsw-alias-border-warning, rgba(214, 136, 0, .38)); color: var(--dsw-alias-label-warning, #8a5a00); }
.dfx-seg {
  display: inline-flex; align-items: center; gap: 2px; margin-left: auto; padding: 2px;
  border-radius: 8px; background: var(--dsw-alias-bg-layer-2, #f2f2f2);
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
}
.dfx-seg-btn {
  height: 20px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary, #5c5c5c); font: inherit; font-size: 11px; line-height: 20px; cursor: pointer;
}
.dfx-seg-btn:hover { color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-seg-btn--on {
  background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .1);
}
.dfx-search-mode {
  flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center;
  width: 22px; height: 22px; margin-left: 2px; padding: 0; border: 0; border-radius: 6px;
  background: transparent; color: var(--dsw-alias-label-tertiary, #8f8f8f); cursor: pointer;
}
.dfx-search-mode:hover { color: var(--dsw-alias-label-primary, #1b1b1b); background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, .05)); }
.dfx-search-mode--on { color: var(--dfx-brand, #3b6cf6); background: rgba(59, 108, 246, .12); }
.dfx-searchpanel-backdrop { position: fixed; inset: 0; z-index: 92; background: transparent; }
.dfx-searchpanel {
  position: fixed; z-index: 93; width: 440px; max-width: calc(100vw - 16px);
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, #fff);
  border: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .10));
  border-radius: 16px;
  box-shadow: 0 26px 70px rgba(31, 28, 22, .20), 0 2px 8px rgba(31, 28, 22, .06);
}
.dfx-searchpanel-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 15px 18px 5px; flex: 0 0 auto;
}
.dfx-searchpanel-head b { font-size: 15px; font-weight: 650; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-searchpanel-close {
  width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: transparent;
  color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 17px; line-height: 1; cursor: pointer;
}
.dfx-searchpanel-close:hover { background: rgba(127, 127, 127, .12); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-searchpanel-body {
  flex: 1 1 auto; min-height: 0; overflow: auto;
  padding: 4px 18px 12px; display: flex; flex-direction: column; gap: 13px;
}
.dfx-searchpanel-field { display: flex; flex-direction: column; gap: 6px; }
.dfx-searchpanel-label { font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-searchpanel .dfx-searchpanel-input,
.dfx-searchpanel .dfx-searchpanel-ctl select {
  width: 100%; height: 36px; box-sizing: border-box;
  padding: 0 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 1px 1px rgba(31, 28, 22, .03);
  color: var(--dsw-alias-label-primary, #1b1b1b); font: inherit; font-size: 13px; outline: none;
  transition: border-color .13s ease, box-shadow .13s ease, background .13s ease;
}
.dfx-searchpanel .dfx-searchpanel-input:hover,
.dfx-searchpanel .dfx-searchpanel-ctl select:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 20%, transparent);
}
.dfx-searchpanel-input::placeholder,
.dfx-searchpanel-size-box input::placeholder { color: var(--dsw-alias-label-tertiary, #a09a90); }
.dfx-searchpanel .dfx-searchpanel-input:focus,
.dfx-searchpanel .dfx-searchpanel-ctl select:focus {
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 58%, transparent);
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 11%, transparent);
}
.dfx-searchpanel-ctl { position: relative; display: flex; align-items: center; }
.dfx-searchpanel-ctl select { appearance: none; -webkit-appearance: none; padding-right: 32px; cursor: pointer; }
.dfx-searchpanel-ctl select:disabled { opacity: .55; cursor: default; }
.dfx-searchpanel-ctl > svg {
  position: absolute; right: 11px; top: 50%; transform: translateY(-50%);
  color: var(--dsw-alias-label-tertiary, #8f8f8f); pointer-events: none;
}
.dfx-searchpanel-size-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.dfx-searchpanel-unit { width: 86px; flex: 0 0 86px; }
.dfx-searchpanel-unit select { height: 28px; padding: 0 24px 0 9px; font-size: 11px; border-radius: 7px; }
.dfx-searchpanel-unit > svg { right: 8px; }
.dfx-searchpanel-size-row { display: flex; align-items: center; gap: 8px; }
.dfx-searchpanel-size-box {
  flex: 1 1 0; min-width: 0; height: 36px; display: flex; align-items: center; gap: 4px;
  padding: 0 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 1px 1px rgba(31, 28, 22, .03);
  color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 10.5px;
  transition: border-color .13s ease, box-shadow .13s ease, background .13s ease;
}
.dfx-searchpanel-size-box:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 20%, transparent);
}
.dfx-searchpanel-size-box:focus-within {
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 58%, transparent);
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 11%, transparent);
}
.dfx-searchpanel-size-box input {
  flex: 1 1 auto; min-width: 0; height: 100%; border: 0; padding: 0; outline: 0;
  background: transparent; color: var(--dsw-alias-label-primary, #1b1b1b); font: inherit; font-size: 13px;
}
.dfx-searchpanel-dash { color: var(--dsw-alias-label-tertiary, #b0a99c); }
.dfx-searchpanel-actions {
  display: flex; justify-content: flex-end; gap: 10px; padding: 12px 18px 15px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .08)); flex: 0 0 auto;
}
.dfx-root.dfx-glass-strong .dfx-searchpanel {
  background:
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  border: 1px solid var(--dfx-glass-hair);
  -webkit-backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.15)) saturate(1.12);
  backdrop-filter: blur(calc(var(--dfx-glass-blur) * 1.15)) saturate(1.12);
}
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-input,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-ctl select,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-size-box {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 48%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 14%, transparent);
  box-shadow: 0 1px 2px rgba(15, 23, 42, .05);
}
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-input:focus,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-ctl select:focus,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-size-box:focus-within {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 68%, transparent);
}
/* Search filters are a floating sheet; use the studio material as well. */
.dfx-root.dfx-glass-strong .dfx-searchpanel {
  background:
    var(--dfx-glass-glow-a),
    var(--dfx-glass-glow-b),
    var(--dfx-glass-noise),
    var(--dfx-glass-sheen),
    color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-menu), transparent);
  border: .5px solid var(--dfx-glass-card-line);
  border-radius: 18px;
  box-shadow:
    inset 0 1px 0 var(--dfx-glass-edge),
    inset 0 0 0 .5px rgba(255, 255, 255, .34),
    0 32px 80px rgba(15, 23, 42, .22),
    0 8px 24px rgba(15, 23, 42, .10);
  -webkit-backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
  backdrop-filter: blur(var(--dfx-glass-blur)) saturate(1.8);
}
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-input,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-ctl select,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-size-box {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 30%, transparent);
  border: .5px solid rgba(255, 255, 255, .55);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .62), 0 1px 2px rgba(15, 23, 42, .04);
}
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-input:focus,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-ctl select:focus,
.dfx-root.dfx-glass-strong .dfx-searchpanel .dfx-searchpanel-size-box:focus-within {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 48%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-searchpanel-actions {
  border-top-color: rgba(255, 255, 255, .42);
}
.dfx-search .dfx-search-mode:nth-of-type(1) svg { transform: translateY(0); }
.dfx-search .dfx-search-mode:nth-of-type(2) svg { transform: translateY(0.5px); }
/* Search results are one column even when the grid view is active. */
.dfx-rows.dfx-rows--flat { display: block; }
.dfx-searchsum {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 8px 12px 6px; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f8f8f);
}
.dfx-searchsum-count { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary, #1b1b1b); white-space: nowrap; }
.dfx-searchsum-chip {
  padding: 1px 7px; border-radius: 999px; font-size: 10.5px; line-height: 15px; white-space: nowrap;
  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, .05)); color: var(--dsw-alias-label-secondary, #5c5c5c);
}
.dfx-searchsum-chip--warn { color: var(--dsw-alias-label-warning, #8a5a00); background: rgba(214, 136, 0, .12); }
.dfx-searchsum-meta { margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dfx-tile-snippet, .dfx-row-sub {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary, #8f8f8f);
}
.dfx-tile-line {
  position: absolute; top: 6px; right: 8px; padding: 0 4px; border-radius: 4px;
  font-size: 10px; line-height: 14px; font-variant-numeric: tabular-nums;
  color: var(--dfx-brand, #3b6cf6); background: rgba(59, 108, 246, .12);
}
.dfx-row--hit { height: auto; min-height: 42px; padding-top: 4px; padding-bottom: 5px; align-items: center; row-gap: 1px; }
.dfx-row--hit .dfx-row-sub--full { grid-column: 1 / -1; margin: 0 0 0 24px; }
.dfx-row--grouped.dfx-row--hit { height: auto; min-height: 40px; padding: 3px 8px; }
.dfx-row-sub { flex: 1 1 auto; margin-left: 8px; }
.dfx-hit-line {
  flex: 0 0 auto; margin-right: 5px; padding: 0 4px; border-radius: 4px; font-weight: 500;
  font-size: 10px; color: var(--dfx-brand, #3b6cf6); background: rgba(59, 108, 246, .12);
}
.dfx-hit {
  background: rgba(255, 196, 0, .3); color: inherit; border-radius: 3px;
  padding: 0 1px; box-shadow: inset 0 -1px 0 rgba(214, 136, 0, .35);
}
.dfx-search-empty {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 40px 16px; text-align: center; color: var(--dsw-alias-label-tertiary, #8f8f8f);
}
.dfx-search-empty-icon { display: inline-flex; opacity: .65; }
.dfx-search-empty-title { font-size: 12.5px; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-search-empty-hint { font-size: 11px; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-drop-target { outline: 2px solid var(--dfx-brand, #3b6cf6); outline-offset: -2px; border-radius: 8px; }
.dfx-pill--warn {
  color: var(--dsw-alias-label-warning, #8a5a00);
  border-color: var(--dsw-alias-border-warning, rgba(214, 136, 0, .4));
  background: rgba(214, 136, 0, .1);
}
.dfx-quick-backdrop {
  position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center;
  padding: 24px; background: rgba(16, 18, 22, .45);
}
.dfx-quick {
  display: flex; flex-direction: column; width: min(880px, 100%); max-height: 100%;
  border-radius: 12px; overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
}
.dfx-quick-head {
  display: flex; align-items: center; gap: 8px; padding: 8px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
}
.dfx-quick-title { font-weight: 600; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-quick-size { margin-left: auto; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-quick-body { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 12px 14px 16px; display: flex; flex-direction: column; }
.dfx-quick-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; }
.dfx-quick-image { max-width: 100%; max-height: 100%; align-self: center; border-radius: 8px; }
.dfx-quick-media { width: 100%; max-height: 100%; }
.dfx-quick-frame { flex: 1 1 auto; width: 100%; min-height: 420px; border: 0; border-radius: 8px; background: #fff; }
.dfx-quick-note { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.dfx-json { padding: 0 0 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 20px; }
.dfx-json-tools { display: flex; gap: 6px; justify-content: flex-end; margin: 0 0 4px; }
.dfx-json-tool {
  height: 22px; padding: 0 9px; border-radius: 6px; cursor: pointer; font: inherit; font-size: 11px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1));
  background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-secondary, #5c5c5c);
}
.dfx-json-tool:hover { color: var(--dsw-alias-label-primary, #1b1b1b); border-color: var(--dsw-alias-border-l2, rgba(0, 0, 0, .2)); }
.dfx-json-body { display: flex; flex-direction: column; }
.dfx-json-line { display: flex; align-items: stretch; border-radius: 4px; }
.dfx-json-line:hover { background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, .03)); }
.dfx-json-gutter {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: flex-end; gap: 1px;
  width: 52px; padding-right: 8px; user-select: none; color: var(--dsw-alias-label-tertiary, #b3b3b3);
}
.dfx-json-no { min-width: 20px; text-align: right; font-size: 11px; font-variant-numeric: tabular-nums; }
.dfx-json-fold {
  flex: 0 0 auto; width: 14px; height: 16px; padding: 0; border: 0; background: transparent;
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
  color: var(--dsw-alias-label-tertiary, #9a9a9a);
}
.dfx-json-fold:hover { color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-json-fold--none { cursor: default; }
.dfx-json-chevron { display: inline-block; transition: transform .12s ease; font-size: 12px; line-height: 1; }
.dfx-json-chevron::before { content: "\\203A"; }
.dfx-json-chevron--open { transform: rotate(90deg); }
.dfx-json-code {
  flex: 1 1 auto; min-width: 0; display: block; white-space: pre; padding-right: 14px;
  background-image: repeating-linear-gradient(to right, transparent 0 17px, var(--dsw-json-guide, rgba(0, 0, 0, .07)) 17px 18px);
  background-repeat: no-repeat;
}
.dfx-json-key { color: #24292f; }
.dfx-json-idx { color: var(--dsw-alias-label-tertiary, #a3a3a3); }
.dfx-json-punct { color: #9aa0a6; }
.dfx-json-str { color: #0f766e; }
.dfx-json-num { color: #0b6e99; }
.dfx-json-bool { color: #b0245b; }
.dfx-json-null { color: #a13d63; font-style: italic; }
.dfx-json-note { margin-top: 8px; font-size: 11px; color: var(--dsw-alias-label-tertiary, #9a9a9a); }
html[data-ds-theme-source="dark"] .dfx-json-key { color: #e6edf3; }
html[data-ds-theme-source="dark"] .dfx-json-str { color: #56d4b0; }
html[data-ds-theme-source="dark"] .dfx-json-num { color: #6cb6ff; }
html[data-ds-theme-source="dark"] .dfx-json-bool { color: #ff8fab; }
html[data-ds-theme-source="dark"] .dfx-json-null { color: #f0a8c0; }
html[data-ds-theme-source="dark"] .dfx-json-punct { color: #8b949e; }
html[data-ds-theme-source="dark"] .dfx-json-code { --dsw-json-guide: rgba(255, 255, 255, .12); }
.dfx-tablewrap { overflow: auto; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1)); }
.dfx-table { border-collapse: collapse; font-size: 12px; min-width: 100%; }
.dfx-table th, .dfx-table td {
  padding: 5px 9px; text-align: left; white-space: nowrap;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .07));
}
.dfx-table th { position: sticky; top: 0; background: var(--dsw-alias-bg-layer-2, #f7f7f7); font-weight: 600; }
.dfx-table tr:last-child td { border-bottom: 0; }
.dfx-doc { font-size: 13px; line-height: 1.7; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-doc-p { margin: 6px 0; }
.dfx-doc-li { margin: 3px 0 3px 14px; position: relative; }
.dfx-doc-li::before { content: "•"; position: absolute; left: -12px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-doc-h { margin: 12px 0 6px; font-weight: 600; line-height: 1.4; }
.dfx-doc-h:first-child { margin-top: 2px; }
.dfx-doc-h1 { font-size: 16px; }
.dfx-doc-h2 { font-size: 14.5px; }
.dfx-doc-h3 { font-size: 13.5px; }
.dfx-doc-h4 { font-size: 13px; }
.dfx-doc .dfx-tablewrap { margin: 8px 0; }
.dfx-sheet { display: flex; flex-direction: column; gap: 8px; }
.dfx-sheet-tabs { display: flex; flex-wrap: wrap; gap: 4px; }
.dfx-sheet-tab {
  padding: 4px 10px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .12));
  background: transparent; font: inherit; font-size: 12px; color: inherit; cursor: pointer;
}
.dfx-sheet-tab:hover { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .05)); }
.dfx-sheet-tab--active {
  border-color: transparent; background: color-mix(in srgb, var(--dfx-brand) 13%, transparent);
  color: var(--dfx-brand); font-weight: 600;
}
.dfx-preview-hint { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-embed { display: flex; flex-direction: column; height: 100%; min-height: 320px; }
.dfx-embed embed { flex: 1 1 auto; width: 100%; min-height: 300px; border: 0; border-radius: 10px; background: var(--dsw-alias-bg-layer-2, #f7f7f7); }
.dfx-media { width: 100%; border-radius: 10px; background: var(--dsw-alias-bg-layer-2, #f7f7f7); }
.dfx-preview-foot { display: flex; align-items: center; gap: 6px; padding: 8px 12px; flex: 0 0 auto; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .07)); }
.dfx-panemode { display: flex; align-items: center; gap: 1px; padding: 2px; margin-left: auto; border-radius: 8px; background: var(--dsw-alias-bg-layer-2, #f2f2f2); flex: 0 0 auto; }
.dfx-panemode button {
  height: 22px; padding: 0 9px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary, #5c5c5c); font: inherit; font-size: 11px; cursor: pointer;
}
.dfx-panemode button[aria-pressed="true"] { background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); box-shadow: 0 1px 2px rgba(0, 0, 0, .1); }
.dfx-panemode button:disabled { opacity: .38; cursor: default; box-shadow: none; background: transparent; }
.dfx-info { display: flex; flex-direction: column; padding: 2px 0 6px; }
.dfx-info-name { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.dfx-info-row:first-child .dfx-info-value { font-weight: 600; }
.dfx-info-row {
  display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 10px; align-items: center;
  padding: 8px 2px; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); font-size: 12px;
}
.dfx-info-row:last-child { border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); }
.dfx-info-label { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-info-label svg { flex: 0 0 auto; opacity: .8; }
.dfx-info-git { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.dfx-info-git .dfx-git { position: static; top: auto; margin-left: 0; vertical-align: middle; }
.dfx-info-value { line-height: 1.35; }
.dfx-changes { width: min(720px, 92vw); max-height: 74vh; display: flex; flex-direction: column; padding: 0; }
.dfx-changes-head {
  display: flex; align-items: center; gap: 10px; padding: 14px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
}
.dfx-changes-title { display: inline-flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; }
.dfx-changes-sub { font-size: 12px; color: var(--dsw-alias-label-tertiary, #8f97a1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-changes-close {
  margin-left: auto; display: inline-flex; align-items: center; justify-content: center;
  width: 26px; height: 26px; border: 0; border-radius: 7px; background: transparent;
  color: var(--dsw-alias-label-tertiary, #8f97a1); cursor: pointer;
}
.dfx-changes-close:hover { background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, .05)); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-changes-body { overflow: auto; padding: 6px 10px 12px; }
.dfx-changes-group {
  display: flex; align-items: center; gap: 6px; margin: 12px 4px 4px;
  font-size: 11px; font-weight: 650; letter-spacing: .04em; color: var(--dsw-alias-label-tertiary, #8f97a1);
}
.dfx-changes-group .n { font-variant-numeric: tabular-nums; font-weight: 400; }
.dfx-changes-row {
  display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 8px; border: 0; border-radius: 8px;
  background: transparent; color: inherit; font: inherit; font-size: 12.5px; text-align: left; cursor: pointer;
}
.dfx-changes-row:hover { background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, .04)); }
.dfx-changes-path { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-changes-state { flex: 0 0 auto; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-changes-go { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #b3b8bf); font-size: 14px; }
.dfx-changes-foot {
  padding: 10px 16px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
  font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #8f97a1);
}
.dfx-info-value { color: var(--dsw-alias-label-primary, #1b1b1b); word-break: break-all; font-variant-numeric: tabular-nums; user-select: text; }
.dfx-pill {
  display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px;
  border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .12));
  background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c); font: inherit; font-size: 12px; cursor: pointer;
}
.dfx-pill:hover { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .06)); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-pill.dfx-pill--primary {
  border-color: transparent; color: #fff;
  background: var(--dfx-brand, #3b6cf6);
}
.dfx-pill.dfx-pill--primary:hover { background: var(--dfx-brand, #3b6cf6); color: #fff; filter: brightness(1.08); }
.dfx-foot-strong { color: var(--dsw-alias-label-primary, #1b1b1b); font-variant-numeric: tabular-nums; }
.dfx-foot-meta { font-variant-numeric: tabular-nums; font-weight: 500; }
.dfx-foot {
  display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px;
  flex: 0 0 auto; color: var(--dsw-alias-label-secondary, #5b636d); font-size: 11.5px; font-weight: 500; line-height: 1;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .07));
}
/* Every footer item shares one 20px box, so text, icons and pills sit on the
   same optical line no matter what they contain. */
.dfx-foot > span, .dfx-foot > button { display: inline-flex; align-items: center; height: 20px; }
.dfx-foot > .dfx-foot-dot { width: 3px; height: 3px; margin: 0 3px; }
.dfx-foot > .dfx-foot-keys { display: inline-flex; align-items: center; gap: 5px; height: 20px; padding-left: 4px; }
.dfx-foot-key { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary, #5b636d); font-weight: 500; }
.dfx-foot-key svg { color: var(--dsw-alias-label-tertiary, #8f96a0); }
.dfx-foot-selected { color: var(--dsw-alias-label-brand, #3b6cf6); font-weight: 600; font-variant-numeric: tabular-nums; }
.dfx-foot-pill {
  display: inline-flex; align-items: center; gap: 5px; height: 20px; padding: 0 9px;
  border: 0; border-radius: 10px; cursor: pointer; font: inherit; font-size: 11px; font-weight: 500;
  background: rgba(59, 108, 246, .1); color: var(--dsw-alias-label-brand, #3158cf);
}
.dfx-foot-pill svg { color: currentColor; }
.dfx-foot-pill:hover { background: rgba(59, 108, 246, .16); }
.dfx-foot-pill-sub { color: currentColor; opacity: .7; font-weight: 400; }
.dfx-foot-keys { display: inline-flex; align-items: center; gap: 4px; }
.dfx-foot-kb {
  display: inline-flex; align-items: center; height: 16px; padding: 0 4px;
  border: 1px solid rgba(0, 0, 0, .12); border-bottom-width: 1.5px; border-radius: 4px;
  background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-secondary, #5b636d);
  font: inherit; font-size: 10.5px; font-weight: 500; line-height: 1; cursor: pointer;
}
.dfx-foot-kb:hover { color: var(--dsw-alias-label-secondary, #5b636d); }
.dfx-foot-dot { width: 3px; height: 3px; border-radius: 50%; background: currentColor; opacity: .5; }
.dfx-foot-remote { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-secondary, #5b636d); }
.dfx-foot-env {
  display: inline-flex; align-items: center; gap: 0; flex: 0 0 auto; height: 20px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .10));
  border-radius: 999px; background: rgba(127, 127, 127, .055); overflow: hidden;
}
.dfx-foot-env.is-remote {
  border-color: rgba(217, 146, 27, .26); background: rgba(245, 158, 11, .055);
}
.dfx-foot-envsep { width: 1px; height: 11px; flex: 0 0 auto; margin: 0 1px 0 2px; background: var(--dsw-alias-border-l1, rgba(31, 28, 22, .10)); }
.dfx-foot-env > .dfx-foot-envchip {
  display: inline-flex; align-items: center; gap: 5px; height: 18px; padding: 0 8px;
  border: 0; border-radius: 0; background: transparent;
  color: var(--dsw-alias-label-secondary, #6b6458); font-size: 10.5px; line-height: 1; white-space: nowrap;
}
.dfx-foot-env > .dfx-foot-envchip + .dfx-foot-envchip {
  border-left: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .09));
}
.dfx-foot-envchip svg { flex: 0 0 auto; opacity: .62; }
.dfx-foot-envdot {
  width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%;
  background: #22c55e; box-shadow: 0 0 0 2px rgba(34, 197, 94, .14);
}
.dfx-foot-env .dfx-foot-envchip.is-remote {
  color: #96600a; background: rgba(245, 158, 11, .08);
}
.dfx-foot-envchip.is-remote .dfx-foot-envdot {
  background: #f59e0b; box-shadow: 0 0 0 2px rgba(245, 158, 11, .16);
}
.dfx-foot-env .dfx-foot-envchip.is-surface { background: transparent; }
.dfx-foot-envchip.is-dsh { font-variant-numeric: tabular-nums; }
.dfx-foot-git {
  display: inline-flex; align-items: center; gap: 5px;
  line-height: 16px; color: var(--dsw-alias-label-secondary, #5b636d);
}
.dfx-foot-git svg { position: relative; top: .5px; }
.dfx-foot-git > span { line-height: 16px; }
.dfx-foot-git-count { color: var(--dsw-alias-label-secondary, #5b636d); opacity: .85; font-variant-numeric: tabular-nums; }
.dfx-foot-error { color: var(--dsw-alias-label-danger, #c0392b); }
.dfx-spin { animation: dfx-spin 1s linear infinite; }
@keyframes dfx-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .dfx-spin { animation: none; } }
.dfx-viewswitch {
  display: flex; align-items: center; gap: 1px; padding: 2px; margin-left: auto;
  border-radius: 10px; background: var(--dsw-alias-bg-layer-2, #f4f4f4); flex: 0 0 auto;
}
.dfx-panebtn { flex: 0 0 auto; }
.dfx-navbtn--active {
  background: transparent;
  color: color-mix(in srgb, var(--dfx-brand) 72%, var(--dsw-alias-label-secondary, #5c5c5c));
  box-shadow: none;
}
.dfx-navbtn--active:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .06));
  color: var(--dfx-brand);
}
.dfx-row { grid-template-columns: minmax(140px, var(--dfx-col-name)) minmax(56px, var(--dfx-col-type)) minmax(48px, var(--dfx-col-size)) minmax(72px, var(--dfx-col-mtime)) minmax(110px, var(--dfx-col-birthtime)) minmax(110px, var(--dfx-col-atime)); }
.dfx-rows--grid {
  display: grid;
  /* fixed cells rather than 1fr: while the panel grows during its open
     transition the tiles keep their size and only the wrap point moves */
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  grid-auto-rows: 92px;
  justify-content: stretch;
  gap: 2px; padding: 8px 12px 14px; align-content: start;
}
.dfx-rows--grid .dfx-tile { width: 100%; max-width: 104px; justify-self: center; box-sizing: border-box; }
.dfx-iconsize-small .dfx-rows--grid .dfx-tile { max-width: 88px; }
.dfx-iconsize-large .dfx-rows--grid .dfx-tile { max-width: 124px; }
.dfx-tile {
  position: relative;
  position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 6px;
  padding: 10px 6px 8px; border-radius: 10px; cursor: pointer; user-select: none;
  transition: background-color 120ms ease;
  contain: layout paint style;
}
.dfx-tile:hover { background: rgba(127, 127, 127, .13); }
.dfx-tile:hover .dfx-name-text--dim { color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-tile--sel, .dfx-tile--sel:hover { background: var(--dsw-alias-bg-brand-weak, rgba(64, 110, 255, .12)); }
.dfx-tile-icon { display: flex; align-items: center; justify-content: center; width: 52px; height: 52px; color: var(--dsw-alias-label-tertiary, #8b8b8b); }
.dfx-tile-icon--folder { color: var(--dsw-alias-label-brand, #4b7bec); }
.dfx-tile-name {
  max-width: 100%; font-size: 12.5px; line-height: 1.3; text-align: center;
  /* two lines are reserved so every tile lines up; past that a single … */
  min-height: 32px;
  overflow-wrap: anywhere;
  word-break: normal;
  color: var(--dsw-alias-label-secondary, #5c5c5c);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.dfx-menu {
  position: fixed; z-index: 90; min-width: 220px; max-height: calc(100vh - 16px); overflow: auto;
  padding: 6px; display: flex; flex-direction: column; gap: 1px; border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1));
  box-shadow: 0 2px 6px rgba(16, 32, 64, .10), 0 18px 44px rgba(16, 32, 64, .22);
  animation: dfx-menu-in .12s ease-out;
}
@keyframes dfx-menu-in {
  from { opacity: 0; transform: translateY(-3px) scale(.99); }
  to { opacity: 1; transform: none; }
}
/* Row context menu: relaxed spacing, larger icons, one-level submenus. */
.dfx-rowmenu {
  width: 322px; min-width: 322px; box-sizing: border-box; padding: 8px; gap: 1px; border-radius: 16px;
}
.dfx-rowmenu .dfx-menu-strip {
  height: 46px; padding: 0; margin: 0 0 6px; justify-content: flex-start; gap: 6px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .08));
}
.dfx-rowmenu .dfx-menu-quick { width: 42px; height: 32px; border-radius: 8px; }
.dfx-rowmenu .dfx-menu-strip { padding-bottom: 0; }
.dfx-rowmenu .dfx-menu-item {
  height: 40px; padding: 0 12px; gap: 11px; border-radius: 10px;
  font-size: 13.5px;
}
.dfx-rowmenu .dfx-menu-icon { width: 20px; }
.dfx-rowmenu .dfx-menu-icon svg { width: 18px; height: 18px; }
.dfx-rowmenu .dfx-menu-sep { margin: 5px 10px; }
.dfx-rowmenu .dfx-menu-count { padding: 0 12px 5px; font-size: 10.5px; }
.dfx-menu-chev {
  margin-left: auto; flex: 0 0 auto; display: inline-flex; align-items: center;
  color: var(--dsw-alias-label-tertiary, #b0a99c); transform: translateX(1px);
}
.dfx-submenu {
  width: 228px; min-width: 228px; box-sizing: border-box; padding: 6px; z-index: 91;
  border-radius: 13px;
}
.dfx-submenu .dfx-menu-item { height: 36px; padding: 0 10px; gap: 9px; font-size: 13px; border-radius: 8px; }
.dfx-submenu .dfx-menu-icon { width: 19px; }
.dfx-submenu .dfx-menu-hint { font-size: 10px; }
.dfx-menu-strip {
  display: flex; align-items: center; gap: 2px; padding: 1px 2px 7px; margin: 0 0 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .10));
}
.dfx-menu-quick {
  width: 34px; height: 28px; padding: 0; border: 0; border-radius: 7px; background: transparent;
  display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-secondary, #4c463d); cursor: pointer;
}
.dfx-menu-quick:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 7%, transparent); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-menu-quick:disabled { opacity: .35; cursor: default; }
.dfx-menu-quick--danger, .dfx-menu-quick--danger:hover:not(:disabled) { color: var(--dsw-alias-label-danger, #c0392b); }
.dfx-menu-item {
  display: flex; align-items: center; gap: 10px; height: 32px; padding: 0 10px;
  border: 0; border-radius: 9px; background: transparent; color: var(--dsw-alias-label-primary, #1b1b1b);
  font: inherit; font-size: 12.5px; text-align: left; cursor: pointer;
  transition: background .1s ease, color .1s ease;
}
.dfx-menu-item:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 7%, transparent); }
.dfx-menu-item:active:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent); }
.dfx-menu-item:focus-visible { outline: 2px solid var(--dsw-alias-border-brand, #3b6cf6); outline-offset: -2px; }
.dfx-menu-item:disabled { opacity: .38; cursor: default; }
.dfx-menu-item--danger { color: var(--dsw-alias-label-danger, #c0392b); }
.dfx-menu-item--danger:hover:not(:disabled) { background: var(--dsw-alias-bg-danger-weak, rgba(220, 60, 60, .1)); }
.dfx-menu-icon {
  display: inline-flex; justify-content: center; align-items: center; width: 16px; flex: none;
  color: var(--dsw-alias-label-tertiary, #8b8b8b); transition: color .1s ease;
}
.dfx-menu-item:hover:not(:disabled) .dfx-menu-icon { color: var(--dfx-brand); }
.dfx-menu-item--danger .dfx-menu-icon,
.dfx-menu-item--danger:hover:not(:disabled) .dfx-menu-icon { color: inherit; }
.dfx-menu-label { flex: 1 1 auto; white-space: nowrap; }
.dfx-menu-hint {
  flex: none; color: var(--dsw-alias-label-tertiary, #9a9a9a); font-size: 10.5px;
  font-variant-numeric: tabular-nums; letter-spacing: .02em;
}
.dfx-menu-count {
  flex: none; padding: 1px 10px 5px; color: var(--dsw-alias-label-tertiary, #9a9a9a);
  font-size: 10.5px; letter-spacing: .02em;
}
.dfx-menu-sep {
  height: 1px; margin: 5px 4px;
  background: var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
}
.dfx-overlay { position: fixed; inset: 0; z-index: 95; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, .28); }
.dfx-dialog {
  width: min(420px, calc(100vw - 48px)); padding: 18px 18px 14px; display: flex; flex-direction: column; gap: 10px;
  border-radius: 14px; background: var(--dsw-alias-bg-layer-1, #fff);
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1));
  box-shadow: 0 24px 64px rgba(0, 0, 0, .24);
}
.dfx-dialog-title { font-size: 15px; font-weight: 600; }
.dfx-dialog-label { font-size: 12px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-dialog-message { font-size: 13px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-dialog-em { font-weight: 600; color: var(--dsw-alias-label-primary, #1b1b1b); word-break: break-all; }
.dfx-dialog-input {
  height: 34px; padding: 0 10px; border-radius: 9px; font: inherit; outline: none;
  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, .16));
  background: var(--dsw-alias-bg-layer-2, #fafafa); color: inherit;
}
.dfx-dialog-input:focus { border-color: var(--dsw-alias-border-brand, #4b7bec); }
.dfx-transfer-dialog { width: 460px; max-width: calc(100vw - 32px); padding: 0; overflow: hidden; }
.dfx-transfer-dialog .dfx-dialog-title { padding: 16px 18px 8px; }
.dfx-transfer-tools { display: flex; gap: 8px; padding: 4px 18px 10px; }
.dfx-transfer-selected { padding: 0 18px 8px; color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dfx-transfer-tree {
  height: 320px; max-height: min(320px, 48vh); overflow: auto; padding: 6px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
  background: rgba(127, 127, 127, .035);
}
.dfx-transfer-row {
  display: flex; align-items: center; gap: 6px; height: 32px; padding-right: 8px;
  border-radius: 7px; cursor: pointer; white-space: nowrap; font-size: 12.5px;
}
.dfx-transfer-row:hover { background: rgba(127, 127, 127, .10); }
.dfx-transfer-row.is-on { background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 10%, transparent); }
.dfx-transfer-row.is-on .nm { font-weight: 600; }
.dfx-transfer-twist {
  width: 16px; height: 20px; padding: 0; border: 0; border-radius: 4px; background: transparent;
  display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary, #8f8f8f); cursor: pointer; flex: 0 0 auto;
  transform: rotate(0deg); transition: transform .1s ease;
}
.dfx-transfer-twist.is-open { transform: rotate(90deg); }
.dfx-transfer-row .nm { overflow: hidden; text-overflow: ellipsis; }
.dfx-transfer-loading { height: 26px; display: flex; align-items: center; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-transfer-hint { padding: 7px 18px 0; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-transfer-conflict {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 10px 18px 0;
  color: var(--dsw-alias-label-secondary, #5a616b); font-size: 12px;
}
.dfx-transfer-conflict .opt {
  display: inline-flex; align-items: center; gap: 5px; cursor: pointer;
  color: var(--dsw-alias-label-primary, #1b1b1b);
}
.dfx-transfer-conflict input[type="radio"] {
  width: 14px; height: 14px; margin: 0; accent-color: var(--dfx-brand, #3b6cf6);
}
.dfx-transfer-dialog .dfx-dialog-actions { padding: 12px 18px 16px; }
/* Refined folder picker */
.dfx-transfer-dialog {
  width: min(520px, calc(100vw - 32px)); max-width: calc(100vw - 32px);
  padding: 0; overflow: hidden; border-radius: 16px;
}
.dfx-transfer-head { display: flex; align-items: flex-start; gap: 11px; padding: 17px 18px 10px; }
.dfx-transfer-icon {
  width: 36px; height: 36px; border-radius: 10px; flex: 0 0 auto;
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--dfx-brand, #3b6cf6);
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 10%, transparent);
}
.dfx-transfer-titles { flex: 1 1 auto; min-width: 0; }
.dfx-transfer-titles b { display: block; font-size: 15px; font-weight: 650; letter-spacing: .01em; }
.dfx-transfer-titles small { display: block; margin-top: 3px; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-transfer-close {
  width: 28px; height: 28px; border: 0; border-radius: 8px; background: transparent;
  color: var(--dsw-alias-label-tertiary, #8f8f8f); font-size: 17px; line-height: 1; cursor: pointer; flex: 0 0 auto;
}
.dfx-transfer-close:hover { background: rgba(127, 127, 127, .12); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-transfer-crumbs {
  display: flex; align-items: center; gap: 4px; padding: 0 18px 9px;
  font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f8f8f); white-space: nowrap; overflow: hidden;
}
.dfx-transfer-crumbs .crumb {
  max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  border: 0; border-radius: 5px; padding: 2px 6px; background: rgba(127, 127, 127, .07);
  font: inherit; color: var(--dsw-alias-label-secondary, #6b6458); cursor: pointer;
}
.dfx-transfer-crumbs .crumb:hover { background: rgba(127, 127, 127, .13); }
.dfx-transfer-crumbs .crumb.cur { color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 600; }
.dfx-transfer-crumbs .sep { color: var(--dsw-alias-label-tertiary, #b0a99c); }
.dfx-transfer-tools { display: flex; align-items: center; gap: 8px; padding: 0 18px 9px; }
.dfx-transfer-tools .sp { flex: 1 1 auto; }
.dfx-transfer-btn {
  height: 29px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .14));
  border-radius: 7px; background: rgba(255, 255, 255, .55); font: inherit; font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, #4c463d); display: inline-flex; align-items: center; gap: 5px; cursor: pointer;
}
.dfx-transfer-btn:hover:not(:disabled) { background: rgba(127, 127, 127, .10); }
.dfx-transfer-btn:disabled { opacity: .5; cursor: default; }
.dfx-transfer-btn.primary {
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 45%, transparent);
  color: var(--dfx-brand, #3b6cf6);
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 6%, transparent);
}
.dfx-transfer-quick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 18px 9px; }
.dfx-transfer-quick > span { font-size: 10px; letter-spacing: .08em; color: var(--dsw-alias-label-tertiary, #9a9387); margin-right: 1px; }
.dfx-transfer-quick button {
  height: 24px; padding: 0 9px; border: 0; border-radius: 6px; background: rgba(127, 127, 127, .09);
  font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary, #4c463d); cursor: pointer;
}
.dfx-transfer-quick button:hover { background: rgba(127, 127, 127, .15); }
.dfx-transfer-dialog .dfx-transfer-tree {
  margin: 0 14px; height: 330px; max-height: min(330px, 46vh); border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .10));
  background: rgba(255, 255, 255, .28); padding: 0; outline: none;
}
.dfx-transfer-tree-inner { padding: 6px; }
.dfx-transfer-dialog .dfx-transfer-row { height: 32px; padding-right: 8px; }
.dfx-transfer-row.is-root .tag {
  margin-left: auto; font-size: 9.5px; color: var(--dsw-alias-label-tertiary, #9a9387);
  overflow: hidden; text-overflow: ellipsis; max-width: 190px;
}
.dfx-transfer-conflict { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 11px 18px 0; font-size: 12px; color: var(--dsw-alias-label-secondary, #5a616b); }
.dfx-transfer-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 8px; background: rgba(127, 127, 127, .09); }
.dfx-transfer-seg button {
  height: 26px; padding: 0 12px; border: 0; border-radius: 6px; background: transparent;
  font: inherit; font-size: 11.5px; color: var(--dsw-alias-label-secondary, #5a5449); cursor: pointer;
}
.dfx-transfer-seg button.on {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 14%, transparent);
  color: var(--dfx-brand, #3b6cf6); font-weight: 600;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 26%, transparent);
}
.dfx-transfer-dialog .dfx-transfer-actions { padding: 13px 18px 16px; margin-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(31, 28, 22, .08)); }
.dfx-root.dfx-glass-strong .dfx-transfer-dialog {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 82%, transparent);
  -webkit-backdrop-filter: blur(26px) saturate(1.2);
  backdrop-filter: blur(26px) saturate(1.2);
  border: 1px solid var(--dfx-glass-hair, rgba(31, 28, 22, .10));
}

.dfx-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
.dfx-btn {
  height: 30px; padding: 0 14px; border-radius: 9px; font: inherit; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .14));
  background: transparent; color: inherit;
}
.dfx-btn:hover:not(:disabled):not(.dfx-btn--primary):not(.dfx-btn--danger) { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .05)); }
.dfx-btn:focus-visible { outline: 2px solid var(--dsw-alias-border-brand, #3b6cf6); outline-offset: 1px; }
.dfx-btn--primary { border-color: transparent; background: var(--dsw-alias-bg-brand, #3b6cf6); color: #fff; }
.dfx-btn--primary:hover:not(:disabled) { background: var(--dsw-alias-bg-brand-hover, #2f5ce0); }
.dfx-btn--primary:active:not(:disabled) { background: var(--dsw-alias-bg-brand-hover, #2f5ce0); filter: brightness(.94); }
.dfx-btn--danger { border-color: transparent; background: var(--dsw-alias-bg-danger, #d9534f); color: #fff; }
.dfx-btn--danger:hover:not(:disabled) { background: var(--dsw-alias-bg-danger-hover, #c5433f); }
.dfx-btn--danger:active:not(:disabled) { background: var(--dsw-alias-bg-danger-hover, #c5433f); filter: brightness(.92); }
.dfx-btn:disabled { opacity: .5; cursor: default; }
/* ── settings centre ─────────────────────────────────────────────────── */
.dfx-set { width: 1120px; max-width: calc(100vw - 32px); height: 720px; max-height: calc(100vh - 44px); }
.dfx-theme-dark {
  --dsw-alias-label-primary: #e9ebef; --dsw-alias-label-secondary: #b6bcc4; --dsw-alias-label-tertiary: #8b929c;
  --dsw-alias-bg-layer-1: #1e2128; --dsw-alias-bg-layer-2: #171a20; --dsw-alias-bg-layer-3: #2a2f38;
  --dsw-alias-border-l1: rgba(255, 255, 255, .1); --dsw-alias-label-brand: #7aa2ff;
  --dsw-alias-bg-brand-weak: rgba(122, 162, 255, .18);
}
.dfx-theme-light {
  /* Mirrors the light palette DSH itself exposes on <body>, so 浅色 与 自动浅色 完全一致. */
  --dsw-alias-label-primary: #0f1115; --dsw-alias-label-secondary: #61666b; --dsw-alias-label-tertiary: #81858c;
  --dsw-alias-bg-layer-1: #ffffff; --dsw-alias-bg-layer-2: #ffffff; --dsw-alias-bg-layer-3: #ffffff;
  --dsw-alias-border-l1: rgba(0, 0, 0, .04); --dsw-alias-label-brand: #3b6cf6;
  --dsw-alias-bg-brand-weak: rgba(59, 108, 246, .12);
}
.dfx-set-grp { font-size: 10px; font-weight: 600; letter-spacing: .07em; color: var(--dsw-alias-label-secondary, #6b7480); padding: 12px 10px 5px; }
.dfx-set-sect { display: flex; align-items: center; gap: 8px; margin: 18px 0 8px; color: var(--dsw-alias-label-tertiary, #8b949e); }
.dfx-set-sect b { flex: 1 1 auto; font-size: 11px; font-weight: 650; letter-spacing: .06em; color: inherit; }
.dfx-set-sect .n { font-size: 11px; font-variant-numeric: tabular-nums; }
.dfx-set-sect .hint { font-size: 11px; font-weight: 400; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-set-sect .chev { width: 12px; font-size: 10px; }
.dfx-set-sect--custom { margin: 10px 0 6px; padding-left: 14px; }
.dfx-set-sect--custom b { flex: 0 0 auto; }
.dfx-set-sect--custom .ic { display: inline-flex; align-items: center; color: inherit; }
.dfx-set-sect--custom .hint { display: inline-flex; align-items: center; gap: 4px; margin-left: 2px; }
.dfx-set-sect--custom .bulb { font-size: 12px; line-height: 1; }
.dfx-set-sect-toggle { display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: inherit; cursor: pointer; }
.dfx-set-card { margin-top: 0; }
.dfx-set-preset { flex-direction: row; align-items: center; gap: 10px; }
.dfx-set-preset .mini { width: 46px; height: 34px; border-radius: 7px; background: var(--dsw-alias-bg-layer-2, #f4f6fa); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1, #e9ecf1); padding: 5px 6px; display: flex; flex-direction: column; gap: 3px; flex: 0 0 auto; }
.dfx-set-preset .mini i { display: block; height: 3px; border-radius: 2px; background: var(--dsw-alias-border-l1, #dfe4ec); }
.dfx-set-preset .mini i:first-child { width: 60%; }
.dfx-set-preset .mini i:last-child { width: 80%; }
.dfx-set-preset .mini .dots { display: flex; gap: 2px; margin-bottom: 1px; }
.dfx-set-preset .mini .dots span { width: 4px; height: 4px; border-radius: 50%; background: var(--dsw-alias-border-l1, #d7dce5); }
.dfx-set-preset.is-on .mini { background: var(--dsw-alias-bg-brand-weak, #eef3ff); }
.dfx-set-preset .tx { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dfx-set-save { height: 26px; padding: 0 10px 0 8px; border-radius: 999px; background: rgba(55, 160, 90, .1); }
.dfx-mode { display: flex; gap: 10px; }
.dfx-mode-btn { display: flex; flex-direction: column; align-items: center; gap: 5px; border: 0; background: transparent; font: inherit; color: var(--dsw-alias-label-tertiary, #8f97a1); cursor: pointer; padding: 0; font-size: 10.5px; }
.dfx-mode-btn .box { width: 84px; height: 52px; border-radius: 9px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1, #e9ecf1); position: relative; overflow: hidden; }
.dfx-mode-btn .box i { position: absolute; left: 9px; height: 4px; border-radius: 2px; background: var(--dsw-alias-border-l1, #e6eaf0); }
.dfx-mode-btn.is-on { color: var(--dsw-alias-label-brand, #3158cf); font-weight: 600; }
.dfx-mode-btn.is-on .box { box-shadow: 0 0 0 2px var(--dfx-brand, #3b6cf6), 0 8px 18px rgba(59, 108, 246, .16); }
.dfx-mode-btn--dark .box { background: #23272d; }
.dfx-mode-btn--dark .box i { background: rgba(255, 255, 255, .22); }
.dfx-mode-btn--auto .box { background: linear-gradient(100deg, #fff 0 46%, #f1f3f7 50%, #2b3038 56%, #23272d 100%); }
.dfx-mode-btn .tick { position: absolute; right: 5px; bottom: 5px; width: 14px; height: 14px; border-radius: 50%; background: var(--dfx-brand, #3b6cf6); color: #fff; font-size: 8px; display: none; align-items: center; justify-content: center; }
.dfx-mode-btn.is-on .tick { display: flex; }
.dfx-set-chip { height: 24px; padding: 0 9px; border: 1px solid var(--dsw-alias-border-l1, #e4e7ec); border-radius: 7px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-secondary, #5a616b); font: inherit; font-size: 11px; cursor: pointer; white-space: nowrap; flex: 0 0 auto; }
.dfx-accent { gap: 8px; }
.dfx-accent-picker { position: relative; display: inline-flex; align-items: center; }
.dfx-accent-dot--trigger { background: conic-gradient(#3b6cf6, #0fa98a, #e8890c, #e0546e, #7c5cf6, #3b6cf6); }
.dfx-accent-quick { display: flex; align-items: center; gap: 5px; }
.dfx-accent-quick .dfx-accent-quick-dot { width: 16px; height: 16px; border-radius: 5px; }
.dfx-accent-quick .dfx-accent-quick-dot.is-on { box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12), 0 0 0 2px var(--dsw-alias-bg-layer-1, #fff), 0 0 0 3.5px var(--dfx-brand, #3b6cf6); }
.dfx-accent-pop--compact { width: 236px; padding: 9px; }
.dfx-accent-pop--compact .dfx-accent-sv { height: 102px; }
.dfx-accent-pop--compact .dfx-accent-hue { margin-top: 7px; }
.dfx-accent-pop--compact .dfx-accent-foot { margin-top: 7px; }
.dfx-accent-pop--compact .dfx-accent-recent { margin-top: 6px; }
.dfx-accent-pop--combo { width: 324px; }
.dfx-accent-combo { display: flex; align-items: flex-start; gap: 14px; }
.dfx-accent-presets { flex: 1 1 auto; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.dfx-accent-swatch { height: 25px; padding: 0; border: 0; border-radius: 7px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .08); transition: transform 120ms ease; }
.dfx-accent-swatch:hover { transform: scale(1.06); }
.dfx-accent-swatch.is-on { box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12), 0 0 0 2px var(--dsw-alias-bg-layer-1, #fff), 0 0 0 3.5px rgba(0, 0, 0, .28); }
.dfx-accent-right { flex: 0 0 148px; width: 148px; }
.dfx-accent-right .dfx-accent-sv { height: 104px; }
.dfx-accent-recent { display: flex; align-items: center; gap: 7px; margin-top: 9px; }
.dfx-accent-recent-label { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f97a1); margin-right: 2px; }
.dfx-accent-recent-dot { width: 15px; height: 15px; padding: 0; border: 0; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .1); }
.dfx-accent-dot--custom { background: conic-gradient(#3b6cf6, #0fa98a, #e8890c, #e0546e, #7c5cf6, #3b6cf6); }
.dfx-accent-pop {
  position: absolute; right: -4px; top: calc(100% + 10px); z-index: 130;
  width: 238px; padding: 10px; border-radius: 14px;
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 20px 48px rgba(15, 23, 42, .22), 0 0 0 1px rgba(15, 23, 42, .08);
}
.dfx-accent-pop.dfx-accent-pop--combo { width: 324px; }
.dfx-set-row { position: relative; }
.dfx-set-row:has(.dfx-accent-pop) { z-index: 220; }
.dfx-accent-pop { z-index: 300; }
.dfx-accent-sv { position: relative; height: 138px; border-radius: 10px; cursor: crosshair; touch-action: none; }
.dfx-accent-sv-dot { position: absolute; width: 14px; height: 14px; border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 0 2px #fff, 0 0 0 3px rgba(0, 0, 0, .18); pointer-events: none; }
.dfx-accent-hue { margin-top: 9px; height: 12px; border-radius: 999px; background: linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); }
.dfx-accent-hue input { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 12px; margin: 0; background: transparent; cursor: pointer; }
.dfx-accent-hue input::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 0 0 1px rgba(0, 0, 0, .22), 0 1px 3px rgba(0, 0, 0, .25); }
.dfx-accent-foot { margin-top: 9px; display: flex; align-items: center; gap: 8px; }
.dfx-accent-preview { flex: 0 0 auto; width: 22px; height: 22px; border-radius: 7px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12); }
.dfx-accent-hex { flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--dsw-alias-border-l1, #e4e7ec); background: var(--dsw-alias-bg-layer-2, #f7f8fa); color: var(--dsw-alias-label-primary, #1b1b1b); font: 11px ui-monospace, Menlo, monospace; }
.dfx-accent-done { flex: 0 0 auto; height: 26px; padding: 0 10px; border: 0; border-radius: 7px; background: var(--dfx-brand, #3b6cf6); color: #fff; font-size: 11px; cursor: pointer; }
.dfx-root.dfx-glass-strong .dfx-accent-pop {
  background: var(--dsw-alias-bg-layer-1, #fff);
  border: 1px solid var(--dfx-glass-hair);
}
.dfx-accent-dots { display: flex; align-items: center; gap: 6px; }
.dfx-accent-dot {
  width: 18px; height: 18px; padding: 0; border: 0; border-radius: 50%; cursor: pointer;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .10), 0 0 0 0 transparent;
  transition: transform 120ms ease, box-shadow 120ms ease;
}
.dfx-accent-dot:hover { transform: scale(1.15); }
.dfx-accent-dot.is-on {
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12), 0 0 0 2px var(--dsw-alias-bg-layer-1, #fff), 0 0 0 3.5px rgba(0, 0, 0, .28);
}
.dfx-accent-pick { position: relative; width: 22px; height: 22px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.dfx-accent-pick-dot { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .10); pointer-events: none; }
.dfx-accent-pick .dfx-set-color { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.dfx-set-chip.is-on { border-color: transparent; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, .12); }
.dfx-set-cols { display: grid; grid-template-columns: repeat(3, 132px); gap: 10px; }
.dfx-set-col { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.dfx-set-col .cap { font-size: 10px; font-weight: 600; letter-spacing: .05em; color: var(--dsw-alias-label-tertiary, #b6bcc4); }
.dfx-set-col .dfx-seg { width: 100%; }
.dfx-set-col .dfx-seg button { flex: 1 1 0; justify-content: center; padding: 5px 4px; font-size: 11px; }
.dfx-set-color { width: 30px; height: 26px; padding: 0; border: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); border-radius: 7px; background: transparent; }
.dfx-set-navgroup { display: flex; flex-direction: column; }
.dfx-set-navitem svg { opacity: .7; }
.dfx-set-head { display: flex; align-items: center; gap: 10px; height: 52px; padding: 0 16px; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); flex: 0 0 auto; }
.dfx-set-head .t { font-size: 13.5px; font-weight: 600; }
.dfx-set-head .tag { font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f8f8f); background: var(--dsw-alias-bg-layer-2, #f2f4f7); border-radius: 6px; padding: 2px 7px; }
.dfx-set-body { display: flex; flex: 1 1 auto; min-height: 0; }
.dfx-set-nav { width: 200px; flex: 0 0 auto; display: flex; flex-direction: column; min-height: 0; padding: 12px 9px; background: var(--dsw-alias-bg-layer-2, #fafbfc); border-right: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); }
.dfx-set-find { display: flex; align-items: center; gap: 7px; height: 32px; padding: 0 10px; margin-bottom: 10px; border-radius: 9px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); color: var(--dsw-alias-label-tertiary, #9aa1a9); font-size: 12px; flex: 0 0 auto; }
.dfx-set-find input { flex: 1 1 auto; min-width: 0; border: 0; outline: 0; background: transparent; font: inherit; color: inherit; }
.dfx-set-grp { font-size: 10px; font-weight: 600; letter-spacing: .07em; color: var(--dsw-alias-label-secondary, #6b7480); padding: 12px 10px 5px; }
.dfx-set-navitem { display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; font: inherit; font-size: 12.5px; font-weight: 400; color: var(--dsw-alias-label-secondary, #5a616b); text-align: left; cursor: pointer; }
.dfx-set-navitem.is-on { background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 600; box-shadow: 0 1px 2px rgba(16, 24, 40, .08); }
.dfx-set-pane { flex: 1 1 auto; min-width: 0; overflow: auto; padding: 18px 26px; background: var(--dsw-alias-bg-layer-2, #f7f8fa); }
.dfx-set-title { font-size: 17px; font-weight: 650; letter-spacing: -.01em; }
.dfx-set-sub { font-size: 11.5px; color: var(--dsw-alias-label-secondary, #5c5c5c); margin-top: 4px; }
.dfx-set-presets { display: flex; gap: 10px; margin: 16px 0 4px; }
.dfx-set-preset { flex: 1 1 0; display: flex; flex-direction: column; gap: 3px; padding: 11px 13px; border: 0; border-radius: 13px; background: var(--dsw-alias-bg-layer-1, #fff); font: inherit; text-align: left; cursor: pointer; color: inherit; box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16, 24, 40, .06)); }
.dfx-set-preset.is-on { box-shadow: 0 0 0 2px var(--dfx-brand, #3b6cf6), 0 8px 20px rgba(59, 108, 246, .14); }
.dfx-set-preset b { font-size: 13px; font-weight: 600; }
.dfx-set-preset small { font-size: 10.5px; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-set-card { border-radius: 13px; overflow: hidden; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16, 24, 40, .06)), 0 1px 2px rgba(16, 24, 40, .04); margin-top: 10px; }
.dfx-set-chead { display: flex; align-items: center; gap: 9px; width: 100%; padding: 11px 16px; border: 0; background: transparent; font: inherit; color: var(--dsw-alias-label-primary, #3d444d); cursor: pointer; text-align: left; }
.dfx-set-chead b { flex: 1 1 auto; font-size: 12px; font-weight: 600; }
.dfx-set-chead .n { font-size: 11px; color: var(--dsw-alias-label-tertiary, #b3b9c1); font-variant-numeric: tabular-nums; }
.dfx-set-chead .chev { width: 12px; font-size: 10px; color: var(--dsw-alias-label-tertiary, #aab1b9); }
.dfx-set-row { display: grid; grid-template-columns: 22px minmax(0, 1fr) 430px; align-items: center; gap: 14px; padding: 11px 16px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .05)); }
.dfx-set-row .ic { width: 22px; height: 22px; border-radius: 7px; background: var(--dsw-alias-bg-layer-2, #f4f6f9); color: var(--dsw-alias-label-tertiary, #8b949e); display: flex; align-items: center; justify-content: center; }
.dfx-set-row .lb b { display: block; font-size: 12.5px; font-weight: 500; }
.dfx-set-row .lb small { display: block; margin-top: 2px; font-size: 11px; color: var(--dsw-alias-label-secondary, #5c5c5c); }
/* Shortcuts page: four tinted group cards, keycaps on the right. */
.dfx-sc { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 0 12px 10px; }
.dfx-sc-card {
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); border-radius: 12px; overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-sc-head { display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 12.5px; }
.dfx-sc-ic {
  display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px;
  border-radius: 7px; background: var(--dsw-alias-bg-layer-1, #fff);
}
.dfx-sc-body { padding: 0 12px 6px; }
.dfx-sc-note {
  display: flex; align-items: center; gap: 6px; margin: 0 14px 10px;
  font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #8f97a1);
}
.dfx-sc-note .bulb { font-size: 12px; line-height: 1; }
.dfx-sc-row {
  display: flex; align-items: center; gap: 10px; min-height: 28px;
  border-bottom: 1px dashed var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); font-size: 12px;
}
.dfx-sc-row:last-child { border-bottom: 0; }
.dfx-sc-row .n { flex: 1 1 auto; min-width: 0; color: var(--dsw-alias-label-secondary, #5a616b); }
.dfx-sc-row .k { display: inline-flex; gap: 4px; flex: 0 0 auto; }
.dfx-sc-kbd {
  display: inline-flex; align-items: center; justify-content: center; height: 20px; padding: 0 6px;
  border-radius: 5px; border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .1));
  border-bottom-color: var(--dsw-alias-border-l2, rgba(0, 0, 0, .16));
  background: var(--dsw-alias-bg-layer-2, #f7f8fa);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 600;
  color: var(--dsw-alias-label-secondary, #4b5563);
}
@media (max-width: 760px) { .dfx-sc { grid-template-columns: 1fr; } }
.dfx-set-row .ctl { display: flex; align-items: center; gap: 9px; justify-content: flex-end; flex-wrap: wrap; min-width: 0; }
.dfx-set-inline { display: flex; align-items: center; gap: 9px; }
.dfx-set-range { width: 132px; accent-color: var(--dfx-brand, #3b6cf6); }
.dfx-glass-image-ctl { display: flex; align-items: center; justify-content: flex-end; gap: 7px; flex-wrap: wrap; }
.dfx-glass-picker { position: relative; display: flex; justify-content: flex-end; }
.dfx-glass-picker-trigger { display: flex; align-items: center; gap: 9px; max-width: 360px; height: 42px; padding: 4px 9px 4px 5px; border: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); border-radius: 10px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); cursor: pointer; text-align: left; }
.dfx-glass-picker-trigger:hover { border-color: var(--dfx-brand, #3b6cf6); }
.dfx-glass-picker-trigger:focus-visible { outline: 2px solid var(--dfx-brand, #3b6cf6); outline-offset: 2px; }
.dfx-glass-picker-thumb { width: 48px; height: 32px; border-radius: 6px; overflow: hidden; display: grid; place-items: center; flex: 0 0 auto; background: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f2f4f7) 80%, transparent); color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-glass-picker-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.dfx-glass-picker-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.dfx-glass-picker-copy b { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; font-weight: 600; }
.dfx-glass-picker-copy small { font-size: 10px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-glass-picker-chev { margin-left: 4px; font-size: 10px; opacity: .6; }
.dfx-glass-picker-backdrop { position: fixed; inset: 0; z-index: 450; background: transparent; }
.dfx-glass-picker-pop { z-index: 451; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 14px; overflow: auto; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 24px 56px rgba(15,23,42,.26), 0 0 0 1px rgba(15,23,42,.08); }
.dfx-glass-picker-trigger--glass { border-color: var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 10%, transparent); box-shadow: inset 0 0 0 1px var(--dfx-glass-hair, color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent)); -webkit-backdrop-filter: none; backdrop-filter: none; }
.dfx-glass-picker-pop--glass { border: .5px solid rgba(255,255,255,.64); background: radial-gradient(120% 115% at 8% 0%, rgba(111,157,255,.20), transparent 58%), radial-gradient(110% 110% at 100% 100%, rgba(180,149,255,.16), transparent 60%), linear-gradient(145deg, rgba(255,255,255,.28), rgba(255,255,255,.08) 48%, rgba(255,255,255,.02) 82%), color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 56%, transparent); -webkit-backdrop-filter: blur(30px) saturate(1.8); backdrop-filter: blur(30px) saturate(1.8); box-shadow: inset 0 1px 0 rgba(255,255,255,.88), inset 0 0 0 .5px rgba(255,255,255,.34), 0 32px 80px rgba(15,23,42,.22), 0 8px 24px rgba(15,23,42,.10); }
.dfx-glass-picker-pop--glass .dfx-set-chip { border-color: transparent; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 16%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent); color: var(--dsw-alias-label-secondary, #5b636d); }
.dfx-glass-picker-pop--glass .dfx-set-chip:hover { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 24%, transparent); }
.dfx-glass-picker-pop--glass .dfx-seg { background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 10%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent); border-color: transparent; }
.dfx-glass-picker-pop--glass .dfx-seg button { background: transparent; }
.dfx-glass-picker-pop--glass .dfx-seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 5%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 16%, transparent), 0 1px 2px rgba(16,24,40,.05); color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 600; }
.dfx-glass-picker-pop--glass .dfx-seg button[aria-pressed="false"] { background: transparent; }
.dfx-glass-picker-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dfx-glass-picker-head b { font-size: 13px; font-weight: 650; }
.dfx-glass-picker-close { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c); cursor: pointer; }
.dfx-glass-picker-close:hover { background: rgba(127,127,127,.12); }
.dfx-glass-picker-actions { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.dfx-glass-picker-actions .dfx-glass-image-name { margin-right: auto; }
.dfx-glass-picker-label { font-size: 11px; font-weight: 600; color: var(--dsw-alias-label-secondary, #5c5c5c); margin-top: 2px; }
.dfx-glass-picker-pop .dfx-glass-recents { justify-content: flex-start; }
.dfx-glass-image-name { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-glass-image-error { color: var(--dsw-alias-label-danger, #c0392b); font-size: 11px; }
.dfx-glass-recents { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: wrap; }
.dfx-glass-recent { position: relative; width: 50px; height: 36px; padding: 0; border: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); border-radius: 8px; overflow: hidden; background: var(--dsw-alias-bg-layer-2, #f2f4f7); cursor: pointer; }
.dfx-glass-recent img { width: 100%; height: 100%; object-fit: cover; display: block; }
.dfx-glass-recent span { position: absolute; right: 3px; bottom: 2px; padding: 1px 4px; border-radius: 4px; background: rgba(0,0,0,.55); color: #fff; font-size: 9px; line-height: 1.25; }
.dfx-glass-recent.is-on { outline: 2px solid var(--dfx-brand, #3b6cf6); outline-offset: 1px; }
.dfx-glass-recent:hover { border-color: var(--dfx-brand, #3b6cf6); }
.dfx-glass-recent:focus-visible { outline: 2px solid var(--dfx-brand, #3b6cf6); outline-offset: 2px; }
.dfx-set-num { display: inline-flex; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
.dfx-set-num input { width: 58px; height: 26px; border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .12)); border-radius: 7px; background: var(--dsw-alias-bg-layer-1, #fff); color: inherit; font: 12px ui-monospace, Menlo, monospace; text-align: center; }
.dfx-set-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 64px 0; color: var(--dsw-alias-label-tertiary, #b3b9c1); }
.dfx-set-empty b { font-size: 13px; color: var(--dsw-alias-label-secondary, #6b7280); }
.dfx-set-foot { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 16px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); background: var(--dsw-alias-bg-layer-1, #fff); font-size: 11.5px; color: var(--dsw-alias-label-secondary, #5c5c5c); flex: 0 0 auto; }
.dfx-set-foot .sp { flex: 1 1 auto; }
.dfx-set-save { display: inline-flex; align-items: center; gap: 7px; }
.dfx-set-save i { width: 6px; height: 6px; border-radius: 50%; background: #37a05a; display: inline-block; position: relative; }
.dfx-set-save.is-live i::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 1px solid rgba(55, 160, 90, .4); animation: dfx-set-pulse 2s ease-out infinite; }
@keyframes dfx-set-pulse { 0% { transform: scale(.6); opacity: .9; } 70% { transform: scale(1.6); opacity: 0; } 100% { opacity: 0; } }
.dfx-density-compact .dfx-row { height: 26px; }
.dfx-iconsize-small .dfx-rows--grid { grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); grid-auto-rows: 80px; }
.dfx-iconsize-large .dfx-rows--grid { grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); grid-auto-rows: 106px; }
.dfx-density-comfortable .dfx-row { height: 36px; }
/* layout overrides that must win over the base card rules above */
.dfx-set .dfx-set-preset { flex-direction: row; align-items: center; gap: 11px; padding: 12px 14px; }
.dfx-set .dfx-set-preset .mini { width: 56px; height: 40px; }
.dfx-set .dfx-set-preset .tx { flex: 1 1 auto; }
.dfx-set .dfx-set-preset b { font-size: 13px; }
.dfx-set .dfx-set-row { grid-template-columns: 22px minmax(0, 1fr) 470px; }
.dfx-set .dfx-set-cols { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.dfx-set .dfx-set-col .dfx-seg button { white-space: nowrap; padding: 5px 6px; gap: 4px; }
.dfx-set .dfx-set-sect { margin: 18px 0 8px; }
.dfx-set .dfx-set-card { border-radius: 13px; }
/* final polish: match the design mockup more closely */
.dfx-set { width: 1180px; height: 750px; }
.dfx-set-head { height: 54px; }
.dfx-set-head .dfx-opt-badge { width: 26px; height: 26px; border-radius: 8px; background: rgba(59, 108, 246, .12); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; }
.dfx-set-nav { width: 208px; padding: 14px 10px; }
.dfx-set-find { height: 34px; margin-bottom: 12px; }
.dfx-set-grp { font-size: 10.5px; padding: 14px 10px 6px; }
.dfx-set-navitem { height: 30px; padding: 0 10px 0 12px; gap: 9px; border-radius: 9px; font-size: 12.5px; }
.dfx-set-navitem svg { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary, #8f97a1); opacity: 1; }
.dfx-set-navitem.is-on svg { color: var(--dsw-alias-label-brand, #3b6cf6); }
.dfx-set-navitem.is-on { background: var(--dsw-alias-bg-brand-weak, rgba(59, 108, 246, .1)); color: var(--dsw-alias-label-brand, #3158cf); font-weight: 600; box-shadow: none; }
.dfx-set-navitem.is-on svg { opacity: 1; }
.dfx-set-pane { padding: 22px 30px 22px; }
.dfx-set-title { font-size: 18px; }
.dfx-set-sub { font-size: 12px; margin-top: 5px; }
.dfx-set-presets { gap: 12px; margin: 18px 0 6px; }
.dfx-set-preset { min-height: 72px; padding: 13px 15px; border-radius: 14px; gap: 13px; }
.dfx-set-preset .mini { width: 58px; height: 42px; padding: 7px; gap: 4px; border-radius: 8px; }
.dfx-set-preset .mini i { height: 4px; }
.dfx-set-preset .mini .dots span { width: 5px; height: 5px; }
.dfx-set-preset b { font-size: 13.5px; }
.dfx-set-preset small { font-size: 11px; }
.dfx-set-sect { margin: 22px 0 10px; gap: 9px; }
.dfx-set-sect b { font-size: 12px; letter-spacing: .01em; }
.dfx-set-sect .n { font-size: 11.5px; }
.dfx-set-sect .hint { font-size: 11.5px; }
.dfx-set-card { border-radius: 14px; box-shadow: 0 0 0 1px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .05); }
.dfx-set-row { padding: 14px 18px; gap: 16px; min-height: 56px; }
.dfx-set-row .ic { width: 24px; height: 24px; border-radius: 8px; }
.dfx-set-row .lb b { font-size: 13.5px; }
.dfx-set-row .lb small { font-size: 11.5px; margin-top: 3px; }
.dfx-set .dfx-set-row { grid-template-columns: 24px minmax(0, 1fr) 470px; }
.dfx-set .dfx-seg { padding: 3px; border-radius: 9px; }
.dfx-set .dfx-seg button { padding: 5px 11px; font-size: 11.5px; border-radius: 7px; }
.dfx-set .dfx-seg button[aria-pressed="true"] { background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 1px 2px rgba(16, 24, 40, .12); font-weight: 600; }
.dfx-mode-btn .box { width: 96px; height: 58px; border-radius: 10px; }
.dfx-mode-btn { font-size: 11px; gap: 6px; }
.dfx-mode-btn .box i { height: 4px; left: 11px; }
.dfx-set-cols { gap: 12px; }
.dfx-set-col { gap: 6px; }
.dfx-set-col .cap { font-size: 10px; }
.dfx-set-col .dfx-seg button { padding: 5px 4px; font-size: 11px; }
.dfx-set-foot { height: 54px; }
.dfx-set-save { font-size: 11.5px; }
/* compact size: same layout and rhythm, scaled down */
.dfx-set { width: 1000px; height: 662px; padding: 0; gap: 0; box-sizing: border-box; overflow: hidden; }
.dfx-set-head { height: 48px; padding: 0 14px; }
.dfx-set-head .dfx-opt-badge { width: 24px; height: 24px; border-radius: 7px; }
.dfx-set-nav { width: 186px; padding: 12px 8px; }
.dfx-set-find { height: 30px; margin-bottom: 8px; }
.dfx-set-grp { font-size: 10px; padding: 10px 9px 4px; }
.dfx-set-navitem { height: 28px; padding: 0 9px 0 19px; font-size: 12px; font-weight: 400; gap: 9px; border-radius: 8px; }
.dfx-set-navitem svg { width: 15px; height: 15px; flex: 0 0 15px; }
.dfx-set-pane { padding: 16px 22px 16px; }
.dfx-set-title { font-size: 16px; }
.dfx-set-sub { font-size: 11px; margin-top: 3px; }
.dfx-set-presets { gap: 9px; margin: 14px 0 4px; }
.dfx-set-preset { min-height: 62px; padding: 10px 12px; gap: 10px; border-radius: 12px; }
.dfx-set-preset .mini { width: 48px; height: 34px; padding: 5px; gap: 3px; border-radius: 7px; }
.dfx-set-preset .mini i { height: 3px; }
.dfx-set-preset b { font-size: 12.5px; }
.dfx-set-preset small { font-size: 10.5px; }
.dfx-set-sect { margin: 16px 0 7px; gap: 7px; }
.dfx-set-sect b { font-size: 11px; }
.dfx-set-sect .n, .dfx-set-sect .hint { font-size: 10.5px; }
.dfx-set-card { border-radius: 12px; }
.dfx-set-row { min-height: 48px; padding: 10px 14px; gap: 12px; }
.dfx-set .dfx-set-row { grid-template-columns: 22px minmax(0, 1fr) 400px; }
.dfx-set-row .ic { width: 20px; height: 20px; border-radius: 7px; }
.dfx-set-row .lb b { font-size: 12.5px; }
.dfx-set-row .lb small { font-size: 10.5px; margin-top: 2px; }
.dfx-set .dfx-seg { padding: 2px; border-radius: 8px; }
.dfx-set .dfx-seg button { padding: 4px 9px; font-size: 11px; border-radius: 6px; }
.dfx-mode { gap: 9px; }
.dfx-mode-btn { font-size: 10px; gap: 4px; }
.dfx-mode-btn .box { width: 78px; height: 46px; border-radius: 8px; }
.dfx-mode-btn .box i { left: 9px; height: 3px; }
.dfx-set-reset-none { display: none; }
.dfx-set-cols { gap: 8px; }
.dfx-set .dfx-set-cols { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.dfx-set-col .cap { font-size: 9.5px; }
.dfx-set-col .dfx-seg button { padding: 4px 3px; font-size: 10.5px; }
.dfx-set-col .dfx-seg button svg { display: none; }
.dfx-set-row .ctl { gap: 6px; }
.dfx-set-row .ctl .dfx-set-chip { height: 22px; padding: 0 7px; font-size: 10.5px; }
.dfx-set-foot { height: 46px; padding: 0 14px; }
.dfx-set-save { font-size: 11px; height: 24px; }
.dfx-btn { height: 28px; padding: 0 12px; font-size: 11.5px; }
.dfx-set-hero { padding: 14px; gap: 12px; border-radius: 12px; margin: 14px 0 6px; }
.dfx-set-hero-icon { width: 46px; height: 46px; border-radius: 13px; }
.dfx-set-hero-name { font-size: 14px; }
.dfx-set-hero-desc { font-size: 11px; }
.dfx-set-card--closed .dfx-set-summary { padding: 11px 14px; font-size: 11px; }
.dfx-access-confirm { width: min(470px, calc(100vw - 32px)); padding: 22px 22px 18px; gap: 12px; border-radius: 16px; }
.dfx-access-confirm-head { display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 650; letter-spacing: -.01em; }
.dfx-access-confirm-ic { flex: 0 0 28px; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; color: var(--dsw-alias-label-warning, #8a5a00); background: rgba(214,136,0,.14); }
.dfx-access-confirm .dfx-dialog-message { font-size: 12px; line-height: 1.75; }
.dfx-access-warning { padding: 10px 12px; border-radius: 10px; font-size: 11px; line-height: 1.7; color: var(--dsw-alias-label-warning, #8a5a00); background: rgba(214,136,0,.09); border: 1px solid rgba(214,136,0,.18); }
.dfx-access-agree { display: flex; align-items: center; gap: 7px; width: 100%; padding: 2px 0; border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c); font: inherit; font-size: 11px; text-align: left; cursor: pointer; }
.dfx-access-checkbox { flex: 0 0 14px; width: 14px; height: 14px; border: 1px solid var(--dsw-alias-border-l2, #b2bccb); border-radius: 4px; background: var(--dsw-alias-bg-layer-1, #fff); }
.dfx-access-agree.is-on .dfx-access-checkbox { border-color: var(--dsw-alias-label-brand, #3b6cf6); background: var(--dsw-alias-label-brand, #3b6cf6); box-shadow: inset 0 0 0 3px var(--dsw-alias-bg-layer-1, #fff); }
.dfx-access-agree-hint { margin-left: auto; font-size: 10px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-access-confirm .dfx-dialog-actions { margin-top: 4px; }
/* 版本更新 */
.dfx-upd-msg { margin-top: 9px; padding: 9px 12px; border-radius: 10px; background: rgba(59,108,246,.07); color: var(--dsw-alias-label-secondary, #5a616b); font-size: 11px; line-height: 1.55; }
.dfx-upd-ov { position: relative; overflow: hidden; display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 18px; background: linear-gradient(135deg, rgba(59,108,246,.09), rgba(59,108,246,.03) 55%, transparent); box-shadow: 0 0 0 1px rgba(59,108,246,.12), 0 10px 26px rgba(59,108,246,.07); margin-top: 4px; }
.dfx-upd-ov::after { content: ""; pointer-events: none; position: absolute; right: -36px; top: -80px; width: 200px; height: 200px; border-radius: 50%; background: radial-gradient(circle, rgba(59,108,246,.14), transparent 62%); }
.dfx-upd-ov .ico { position: relative; width: 50px; height: 50px; border-radius: 16px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 22px rgba(59,108,246,.2); flex: 0 0 auto; }
.dfx-upd-ov .v { font: 28px/1 ui-monospace, Menlo, monospace; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.dfx-upd-ov .pill { display: inline-flex; align-items: center; gap: 4px; margin-left: 9px; font-size: 10px; border-radius: 999px; padding: 3px 9px; vertical-align: 3px; }
.dfx-upd-ov .pill.ok { color: #2f7a44; background: rgba(55,160,90,.13); }
.dfx-upd-ov .pill.new { color: #b26a00; background: rgba(245,166,35,.16); }
.dfx-upd-ov .pill.idle { color: var(--dsw-alias-label-tertiary, #8f97a1); background: var(--dsw-alias-bg-layer-2, #f2f4f7); }
.dfx-upd-ov .meta { display: flex; align-items: center; gap: 7px; margin-top: 6px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-upd-ov .meta .sep { width: 3px; height: 3px; border-radius: 50%; background: var(--dsw-alias-border-l1, #c9ced6); }
.dfx-upd-ov .sp { flex: 1 1 auto; }
.dfx-upd-ov .acts { position: relative; display: flex; gap: 7px; }
.dfx-upd-card { margin-top: 11px; border-radius: 16px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.06)), 0 6px 18px rgba(16,24,40,.05); overflow: hidden; }
.dfx-upd-head { display: flex; align-items: center; gap: 8px; padding: 12px 15px 0; font-size: 11.5px; font-weight: 600; }
.dfx-upd-head .ci { width: 20px; height: 20px; border-radius: 6px; background: rgba(59,108,246,.1); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; font-size: 10px; }
.dfx-upd-head .tag3 { font-size: 9px; font-weight: 500; color: var(--dsw-alias-label-brand, #3158cf); background: rgba(59,108,246,.1); border-radius: 5px; padding: 1px 6px; }
.dfx-upd-head .sp { flex: 1 1 auto; }
.dfx-upd-head .more { font-size: 10px; font-weight: 500; color: var(--dsw-alias-label-brand, #3158cf); border: 0; background: transparent; cursor: pointer; padding: 0; }
.dfx-upd-notes { margin: 9px 0 0; padding: 0 16px; list-style: none; font-size: 10.5px; line-height: 1.9; color: var(--dsw-alias-label-primary, #3d444d); }
.dfx-upd-notes li { position: relative; padding-left: 15px; }
.dfx-upd-notes li::before { content: "›"; position: absolute; left: 2px; color: rgba(59,108,246,.55); font-weight: 700; }
.dfx-upd-notes b { font-weight: 600; }
.dfx-upd-notes .nt { display: inline-block; font-size: 8.5px; border-radius: 4px; padding: 0 4px; margin-right: 5px; vertical-align: 1px; }
.dfx-upd-notes .nt.new { background: rgba(59,108,246,.1); color: var(--dsw-alias-label-brand, #3158cf); }
.dfx-upd-notes .nt.fix { background: rgba(245,166,35,.16); color: #b26a00; }
.dfx-upd-acts { display: flex; gap: 6px; padding: 10px 15px 12px; }
.dfx-upd-acts .dfx-set-chip { height: 25px; font-size: 10px; }
.dfx-upd-hist2 { margin-top: 11px; border-radius: 16px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.06)); overflow: hidden; }
.dfx-upd-hrow { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 15px; border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.05)); background: transparent; font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary, #3d444d); text-align: left; cursor: pointer; }
.dfx-upd-hrow.is-on { background: rgba(59,108,246,.045); }
.dfx-upd-hrow .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-border-l1, #dfe4ec); flex: 0 0 auto; }
.dfx-upd-hrow.is-on .dot { background: var(--dfx-brand, #3b6cf6); box-shadow: 0 0 0 3px rgba(59,108,246,.14); }
.dfx-upd-hrow .v { width: 48px; font: 10.5px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-brand, #3158cf); }
.dfx-upd-hrow .d { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-upd-hrow .cur { font-size: 8.5px; color: #2f7a44; background: rgba(55,160,90,.12); border-radius: 4px; padding: 1px 5px; }
.dfx-upd-hrow .tm { font-size: 9.5px; color: var(--dsw-alias-label-tertiary, #b3b9c1); font-variant-numeric: tabular-nums; }
.dfx-upd-hrow .chev { font-size: 8px; color: var(--dsw-alias-label-tertiary, #b3b9c1); }
.dfx-upd-hnotes { margin: 0; padding: 2px 15px 10px 56px; list-style: none; font-size: 10px; line-height: 1.8; color: var(--dsw-alias-label-secondary, #6b7280); background: rgba(59,108,246,.045); }
.dfx-upd-set { display: flex; align-items: center; gap: 10px; margin-top: 11px; padding: 11px 15px; border-radius: 16px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.06)); }
.dfx-upd-set .lb { flex: 1 1 auto; font-size: 11px; color: var(--dsw-alias-label-secondary, #3d444d); }
.dfx-upd-set .lb small { display: block; margin-top: 1px; font-size: 9.5px; color: var(--dsw-alias-label-tertiary, #a3aab3); }
.dfx-upd-note { margin-top: 8px; font-size: 9.5px; color: var(--dsw-alias-label-tertiary, #aab1ba); text-align: center; }
.dfx-upd-ov { margin-top: 2px; padding: 14px 16px; }
.dfx-upd-card, .dfx-upd-hist2, .dfx-upd-set { margin-top: 9px; }
.dfx-upd-head { padding: 10px 15px 0; }
.dfx-upd-notes { margin-top: 7px; line-height: 1.8; }
.dfx-upd-acts { padding: 8px 15px 10px; }
.dfx-upd-hrow { padding: 8px 15px; font-size: 10.5px; }
.dfx-upd-set { padding: 9px 15px; }
.dfx-upd-note { margin-top: 7px; }
/* polish pass for 版本更新 (layout unchanged) */
.dfx-upd-ov { background: linear-gradient(120deg, rgba(59,108,246,.12), rgba(59,108,246,.04) 45%, transparent 78%), var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px rgba(59,108,246,.14), 0 12px 30px rgba(59,108,246,.10); }
.dfx-upd-ov .ico { width: 54px; height: 54px; border-radius: 17px; box-shadow: 0 10px 22px rgba(59,108,246,.22), inset 0 0 0 1px rgba(59,108,246,.08); }
.dfx-upd-ov .v { font-size: 30px; }
.dfx-upd-ov .pill { font-size: 10.5px; padding: 3px 10px; font-weight: 600; }
.dfx-upd-ov .meta { font-size: 11px; color: var(--dsw-alias-label-secondary, #6b7480); margin-top: 7px; }
.dfx-upd-head { padding: 13px 16px 9px; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.05)); font-size: 12px; }
.dfx-upd-head .ci { width: 22px; height: 22px; border-radius: 7px; }
.dfx-upd-head .tag3 { font-size: 9.5px; padding: 2px 7px; }
.dfx-upd-notes { margin-top: 10px; padding: 0 16px; font-size: 11px; line-height: 2; }
.dfx-upd-notes li { padding-left: 14px; }
.dfx-upd-notes li::before { content: ""; width: 4px; height: 4px; border-radius: 50%; background: rgba(59,108,246,.55); top: 9px; left: 3px; }
.dfx-upd-notes .nt { font-size: 9px; padding: 1px 6px; border-radius: 5px; font-weight: 600; }
.dfx-upd-acts { padding: 10px 16px 13px; gap: 7px; }
.dfx-upd-acts .dfx-set-chip { height: 26px; font-size: 10.5px; }
.dfx-upd-hrow { padding: 9px 16px; font-size: 11px; transition: background-color .12s ease; }
.dfx-upd-hrow:hover { background: rgba(59,108,246,.05); }
.dfx-upd-hrow.is-on { background: linear-gradient(90deg, rgba(59,108,246,.09), rgba(59,108,246,.02)); }
.dfx-upd-hrow .v { width: 52px; font-size: 11px; font-weight: 600; }
.dfx-upd-hrow .tm { font-size: 10px; }
.dfx-upd-set { padding: 11px 16px; }
.dfx-upd-set .lb { font-size: 11.5px; }
.dfx-upd-set .lb small { font-size: 10px; }
.dfx-upd-note { font-size: 10px; }
/* compact (PA) layout: one screen, tighter rhythm */
.dfx-upd-ov { padding: 12px 15px; gap: 12px; }
.dfx-upd-ov .ico { width: 44px; height: 44px; border-radius: 14px; }
.dfx-upd-ov .v { font-size: 24px; }
.dfx-upd-ov .pill { font-size: 9.5px; padding: 2px 8px; margin-left: 8px; vertical-align: 2px; }
.dfx-upd-ov .meta { font-size: 10px; margin-top: 4px; }
.dfx-upd-card, .dfx-upd-hist2 { margin-top: 10px; }
.dfx-upd-head { padding: 10px 14px; font-size: 11.5px; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.05)); }
.dfx-upd-head .ci { width: 20px; height: 20px; }
.dfx-upd-notes { margin: 7px 0 0; padding: 0 14px 2px; font-size: 10.5px; line-height: 1.8; }
.dfx-upd-notes li { padding-left: 13px; }
.dfx-upd-notes li::before { top: 8px; }
.dfx-upd-acts { padding: 5px 14px 9px; }
.dfx-upd-acts .dfx-set-chip { height: 24px; font-size: 9.5px; }
.dfx-upd-hrow { padding: 8px 14px; font-size: 10.5px; }
.dfx-upd-hrow .v { width: 46px; font-size: 10px; }
.dfx-upd-hrow .dot { width: 6px; height: 6px; }
.dfx-upd-hrow .tm { font-size: 9.5px; }
.dfx-upd-setrow { display: flex; align-items: center; gap: 9px; padding: 9px 14px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.05)); background: var(--dsw-alias-bg-layer-2, #fbfcfe); }
.dfx-upd-setrow .lb { font-size: 10.5px; color: var(--dsw-alias-label-secondary, #5a616b); }
/* U2: flat overview + settings rows */
.dfx-upd-ov { display: flex; align-items: center; gap: 13px; padding: 14px 16px; margin-top: 12px; border-radius: 13px; background: linear-gradient(120deg, rgba(59, 108, 246, .10), rgba(59, 108, 246, .03) 52%, transparent 88%), var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px rgba(59, 108, 246, .12); }
.dfx-upd-ov .ic { width: 40px; height: 40px; border-radius: 12px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 4px 12px rgba(59, 108, 246, .14); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.dfx-upd-ov .v { font: 22px/1 ui-monospace, Menlo, monospace; font-weight: 600; letter-spacing: -.02em; }
.dfx-upd-ov .m { display: flex; align-items: center; gap: 7px; margin-top: 5px; font-size: 10px; color: var(--dsw-alias-label-tertiary, #9aa2ac); }
.dfx-upd-ov .dfx-set-chip { height: 28px; padding: 0 12px; font-size: 11.5px; border-radius: 8px; }
.dfx-upd-ov .m .sep { width: 3px; height: 3px; border-radius: 50%; background: var(--dsw-alias-border-l1, #c9ced6); }
.dfx-upd-pill { font-size: 9.5px; border-radius: 999px; padding: 2px 8px; background: var(--dsw-alias-bg-layer-2, #f2f4f7); color: var(--dsw-alias-label-secondary, #6b7280); }
.dfx-upd-pill.ok { background: rgba(55, 160, 90, .12); color: #2f7a44; }
.dfx-upd-pill.new { background: rgba(245, 166, 35, .16); color: #b26a00; }
.dfx-upd-sect { display: flex; align-items: center; gap: 7px; margin: 15px 0 7px; color: var(--dsw-alias-label-tertiary, #9aa2ac); }
.dfx-upd-sect .t { font-size: 10.5px; font-weight: 600; color: var(--dsw-alias-label-secondary, #8f97a1); letter-spacing: .03em; }
.dfx-upd-sect .n { font-size: 10px; color: var(--dsw-alias-label-tertiary, #b3b9c1); }
.dfx-upd-sect .sp { flex: 1 1 auto; }
.dfx-upd-sect .hint { font-size: 10px; color: var(--dsw-alias-label-tertiary, #b3b9c1); }
.dfx-upd-sect .more { border: 0; background: transparent; font: inherit; font-size: 10px; color: var(--dsw-alias-label-brand, #3158cf); cursor: pointer; padding: 0; }
.dfx-upd-card { border-radius: 13px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16, 24, 40, .06)); overflow: hidden; }
.dfx-upd-notes { margin: 0; padding: 13px 16px 13px 30px; list-style: none; font-size: 11px; line-height: 2.1; color: var(--dsw-alias-label-secondary, #3d444d); }
.dfx-upd-notes li { position: relative; }
.dfx-upd-notes li::before { content: ""; position: absolute; left: -9px; top: 8px; width: 3px; height: 3px; border-radius: 50%; background: #a9b0b9; }
.dfx-upd-row { display: grid; box-sizing: border-box; grid-template-columns: 8px 54px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; width: 100%; padding: 11px 16px; border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .05)); background: transparent; font: inherit; font-size: 11px; color: var(--dsw-alias-label-secondary, #3d444d); text-align: left; cursor: pointer; }
.dfx-upd-row:first-child { border-top: 0; }
.dfx-upd-row:hover { background: rgba(59, 108, 246, .03); }
.dfx-upd-row.on { background: rgba(59, 108, 246, .045); }
.dfx-upd-row.static { cursor: default; grid-template-columns: minmax(0, 1fr) auto; }
.dfx-upd-row .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-border-l1, #dfe4ec); }
.dfx-upd-row.on .dot { background: var(--dfx-brand, #3b6cf6); box-shadow: 0 0 0 3px rgba(59, 108, 246, .14); }
.dfx-upd-row .v { font: 10.5px ui-monospace, Menlo, monospace; font-weight: 600; color: var(--dsw-alias-label-brand, #3158cf); }
.dfx-upd-row .d { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-upd-row .tm { font-size: 10px; color: var(--dsw-alias-label-tertiary, #b3b9c1); }
.dfx-upd-row .cur { font-size: 9px; color: #2f7a44; background: rgba(55, 160, 90, .12); border-radius: 5px; padding: 1px 5px; }
.dfx-upd-row .lb { font-size: 11px; }
.dfx-upd-row .sp { flex: 1 1 auto; }
/* 关于 */
.dfx-about-hero { position: relative; overflow: hidden; display: flex; gap: 14px; align-items: center; padding: 16px 18px; margin-top: 2px; border-radius: 18px; background: radial-gradient(130% 150% at 4% 0%, rgba(59,108,246,.1), rgba(59,108,246,.03) 52%, transparent 80%), var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px rgba(59,108,246,.12), 0 10px 26px rgba(59,108,246,.07); }
.dfx-about-hero .ico { width: 54px; height: 54px; border-radius: 16px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 22px rgba(59,108,246,.18); flex: 0 0 auto; }
.dfx-about-hero .name { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 650; }
.dfx-about-hero .ver { font: 10px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-brand, #3158cf); background: rgba(59,108,246,.1); border-radius: 6px; padding: 2px 7px; }
.dfx-about-hero .desc { margin-top: 5px; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-label-secondary, #7a828c); max-width: 560px; }
.dfx-about-hero .acts { display: flex; gap: 7px; margin-top: 10px; }
.dfx-about-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 9px; margin-top: 11px; }
.dfx-about-stat { padding: 11px 13px; border-radius: 12px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.06)), 0 1px 2px rgba(16,24,40,.04); min-width: 0; }
.dfx-about-stat .k { display: flex; align-items: center; gap: 5px; font-size: 9.5px; color: var(--dsw-alias-label-tertiary, #9aa2ac); }
.dfx-about-stat .v { margin-top: 5px; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-about-stat .v.small { font-size: 10.5px; }
.dfx-about-links { margin-top: 11px; border-radius: 13px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.06)); overflow: hidden; }
.dfx-about-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 14px; border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.05)); background: transparent; font: inherit; font-size: 11px; text-align: left; cursor: pointer; }
.dfx-about-item:first-child { border-top: 0; }
.dfx-about-item:hover { background: rgba(59,108,246,.04); }
.dfx-about-item .ii { width: 18px; height: 18px; border-radius: 6px; background: rgba(59,108,246,.08); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; font-size: 9px; flex: 0 0 auto; }
.dfx-about-item .lbl { flex: 0 0 54px; color: var(--dsw-alias-label-secondary, #5a616b); }
.dfx-about-item .val { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary, #5a616b); font-size: 10.5px; }
.dfx-about-item .go { flex: 0 0 auto; font-size: 10px; font-weight: 600; color: var(--dsw-alias-label-brand, #3158cf); }
.dfx-about-thanks { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 10px; font-size: 10px; color: var(--dsw-alias-label-tertiary, #a9b0b9); }
.dfx-set-row { padding: 9px 14px; }
/* Spacer block that keeps the virtual list's scroll height. */
.dfx-vspacer { grid-column: 1 / -1; pointer-events: none; }
/* Markdown preview: long pasted lines must wrap instead of overflowing. */
.dfx-md { overflow-wrap: anywhere; }
.dfx-md code { white-space: pre-wrap; word-break: break-word; }
.dfx-md li { min-width: 0; }
.dfx-about-thanks span { background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 5%, var(--dsw-alias-bg-layer-1, #fff)); border-radius: 999px; padding: 2px 8px; box-shadow: 0 0 0 1px var(--dsw-alias-border-l1, rgba(16,24,40,.09)); }
/* responsive: shrink with the window, then reflow */
@media (max-width: 1120px) {
  .dfx-set { width: calc(100vw - 24px); height: calc(100vh - 28px); max-width: 1000px; max-height: 662px; }
  .dfx-set .dfx-set-row { grid-template-columns: 22px minmax(0, 1fr) 340px; }
  .dfx-set-nav { width: 172px; }
  .dfx-set-col .dfx-seg button { padding: 4px 2px; font-size: 10px; }
}
@media (max-width: 980px) {
  .dfx-set { width: calc(100vw - 20px); height: calc(100vh - 24px); }
  .dfx-set-nav { width: 158px; padding: 10px 7px; }
  .dfx-set .dfx-set-row { grid-template-columns: 20px minmax(0, 1fr) 272px; padding: 9px 12px; gap: 10px; }
  .dfx-set-row .lb b { font-size: 12px; }
  .dfx-set-row .lb small { font-size: 10px; }
  .dfx-set .dfx-seg button { padding: 4px 7px; font-size: 10.5px; }
  .dfx-set-preset { min-height: 56px; padding: 9px 10px; gap: 9px; }
  .dfx-set-preset .mini { width: 42px; height: 30px; }
  .dfx-mode-btn .box { width: 66px; height: 40px; }
  .dfx-set-col .cap { font-size: 9px; }
  .dfx-set-col .dfx-seg button { padding: 4px 1px; font-size: 9.5px; }
  .dfx-set-pane { padding: 12px 18px; }
  .dfx-set-title { font-size: 15px; }
  .dfx-set-presets { margin: 8px 0 0; }
  .dfx-set-sect { margin: 11px 0 5px; }
  .dfx-set-row { padding: 8px 12px; min-height: 44px; }
  .dfx-set-foot { height: 42px; }
  .dfx-set-head { height: 44px; }
}
@media (max-height: 700px) {
  .dfx-set { height: calc(100vh - 24px); max-height: none; }
  .dfx-set-pane { padding-bottom: 12px; }
}
@media (max-width: 720px) {
  .dfx-set { width: calc(100vw - 16px); height: calc(100vh - 20px); max-height: none; }
  .dfx-set-body { flex-direction: column; }
  .dfx-set-nav { display: flex; width: auto; flex: 0 0 auto; flex-direction: row; align-items: center; gap: 4px; overflow-x: auto; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); padding: 8px 10px; }
  .dfx-set-nav .dfx-set-grp { display: none; }
  .dfx-set-navgroup { flex-direction: row; gap: 4px; }
  .dfx-set-navgroup + .dfx-set-navgroup { margin-top: 0; }
  .dfx-set-find { width: 170px; flex: 0 0 auto; margin-bottom: 0; }
  .dfx-set-navitem { height: 26px; padding: 0 8px; white-space: nowrap; }
  .dfx-set-pane { padding: 14px 16px; }
  .dfx-set .dfx-set-row { grid-template-columns: 22px minmax(0, 1fr); align-items: start; }
  .dfx-set .dfx-set-row .ctl { grid-column: 2; justify-content: flex-start; padding: 6px 0 2px; }
  .dfx-set-presets { flex-direction: column; }
  .dfx-mode-btn .box { width: 64px; height: 38px; }
}
@media (max-width: 560px) {
  .dfx-set { width: calc(100vw - 8px); height: calc(100vh - 12px); border-radius: 12px; }
  .dfx-set-cols { grid-template-columns: 1fr; }
  .dfx-set-row .lb small { display: none; }
  .dfx-set-hero { flex-direction: column; align-items: flex-start; }
  .dfx-set-foot { padding: 0 10px; gap: 6px; }
  .dfx-set-head .tag { display: none; }
}
.dfx-set-sect .hint { margin-left: auto; }
.dfx-set-row .ic { width: 20px; height: 20px; border-radius: 0; background: transparent; color: var(--dsw-alias-label-tertiary, #98a0a8); }
.dfx-set .dfx-set-row { min-height: 52px; padding: 12px 18px; }
.dfx-set .dfx-set-row { min-height: 46px; padding: 8px 14px; }
.dfx-mode { gap: 12px; }
.dfx-mode-btn .box { width: 90px; height: 54px; }
.dfx-set-preset { min-height: 70px; }
.dfx-set-preset .mini i { background: #dde3ec; }
.dfx-set-preset { position: relative; }
.dfx-set-preset .ck { position: absolute; top: 10px; right: 10px; width: 16px; height: 16px; border-radius: 50%; background: var(--dfx-brand, #3b6cf6); color: #fff; font-size: 9px; display: none; align-items: center; justify-content: center; }
.dfx-set-preset.is-on .ck { display: flex; }
.dfx-set-preset { transition: box-shadow .15s ease, transform .15s ease; }
.dfx-set-preset:hover { transform: translateY(-1px); }
.dfx-mode-btn .tick { top: 5px; bottom: auto; }
.dfx-set-row { position: relative; transition: background-color .12s ease; }
.dfx-set-row:hover { background: rgba(59, 108, 246, .045); }
.dfx-set-row .ic { width: 24px; height: 24px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2, rgba(15, 23, 42, .05)); color: var(--dsw-alias-label-secondary, #8b949e); }
.dfx-set-card--closed { overflow: hidden; }
.dfx-set-summary { padding: 13px 18px; font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #98a0a8); }
.dfx-set-hero { display: flex; gap: 16px; align-items: center; padding: 18px; border-radius: 14px; background: var(--dsw-alias-bg-layer-1, #fff); box-shadow: 0 0 0 1px rgba(16, 24, 40, .06), 0 1px 3px rgba(16, 24, 40, .05); margin: 18px 0 6px; }
.dfx-set-hero-icon { width: 54px; height: 54px; border-radius: 15px; background: rgba(59, 108, 246, .12); color: var(--dfx-brand, #3b6cf6); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.dfx-set-hero-text { min-width: 0; }
.dfx-set-hero-name { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 650; }
.dfx-set-hero-ver { font: 11px ui-monospace, Menlo, monospace; color: var(--dsw-alias-label-tertiary, #8f97a1); background: var(--dsw-alias-bg-layer-2, #f2f4f7); padding: 2px 7px; border-radius: 6px; }
.dfx-set-hero-tag { font-size: 11px; color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-set-hero-desc { margin: 6px 0 0; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary, #5a616b); max-width: 620px; }
.dfx-set-find:focus-within { box-shadow: inset 0 0 0 1.5px var(--dfx-brand, #3b6cf6), 0 0 0 3px rgba(59, 108, 246, .12); }
.dfx-btn--primary { background: linear-gradient(180deg, #4b78f7 0%, #3b6cf6 100%); }
.dfx-set-row:hover .ic { background: var(--dsw-alias-bg-brand-weak, rgba(59, 108, 246, .1)); color: var(--dsw-alias-label-brand, #3b6cf6); }
.dfx-set-navitem { transition: background-color .12s ease, color .12s ease; }
.dfx-set-navitem:hover { background: rgba(127, 127, 127, .08); }
.dfx-set-navitem.is-on { position: relative; }
.dfx-mode-btn .box { transition: box-shadow .15s ease, transform .15s ease; }
.dfx-mode-btn:hover .box { transform: translateY(-1px); }
.dfx-btn--primary { box-shadow: 0 1px 2px rgba(59, 108, 246, .35), 0 6px 16px rgba(59, 108, 246, .22); }
.dfx-set-save { transition: background-color .2s ease; }

.dfx-opt {
  width: min(430px, calc(100vw - 40px)); padding: 0; gap: 0; overflow: hidden; border-radius: 20px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 1px 2px rgba(16, 32, 64, .06), 0 18px 48px rgba(16, 32, 64, .18);
  animation: dfx-about-in .18s cubic-bezier(.2, .8, .3, 1);
}
.dfx-opt-head {
  position: relative; display: flex; align-items: center; gap: 10px; padding: 16px 18px 14px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--dfx-brand) 9%, transparent), transparent);
  box-shadow: inset 0 -1px 0 var(--dfx-rule, rgba(127, 127, 127, .13));
}
.dfx-opt-badge {
  width: 30px; height: 30px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--dfx-brand) 13%, transparent); color: var(--dfx-brand); flex: 0 0 auto;
}
.dfx-opt-title { font-size: 14px; font-weight: 600; letter-spacing: .01em; }
.dfx-opt-close {
  margin-left: auto; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-tertiary, #8f8f8f); cursor: pointer;
}
.dfx-opt-close:hover { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .06)); color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-opt-body { padding: 2px 18px 4px; }
.dfx-opt-section { display: flex; flex-direction: column; gap: 10px; padding: 13px 0; }
.dfx-opt-section + .dfx-opt-section { box-shadow: inset 0 1px 0 var(--dfx-rule, rgba(127, 127, 127, .12)); }
.dfx-opt-heading { font-size: 10.5px; letter-spacing: .05em; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-opt-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 26px; }
.dfx-opt-label { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-opt-label svg { color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-opt-hint { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-switch {
  position: relative; width: 38px; height: 22px; flex: 0 0 auto; padding: 0; border: 0; border-radius: 999px;
  cursor: pointer; background: rgba(127, 127, 127, .3); transition: background-color .16s ease;
}
.dfx-switch[aria-checked="true"] { background: var(--dfx-brand); }
.dfx-switch span {
  position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .26); transition: transform .16s ease;
}
.dfx-switch[aria-checked="true"] span { transform: translateX(16px); }
.dfx-switch:disabled { opacity: .45; cursor: default; }
.dfx-switch:focus-visible { outline: 2px solid var(--dfx-brand); outline-offset: 2px; }
.dfx-seg { display: inline-flex; gap: 1px; padding: 2px; border-radius: 9px; background: var(--dsw-alias-bg-layer-2, #f4f4f4); }
.dfx-seg button {
  display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border: 0; border-radius: 7px;
  background: transparent; font: inherit; font-size: 12px; color: inherit; cursor: pointer;
}
.dfx-seg button[aria-pressed="true"] {
  background: var(--dsw-alias-bg-layer-1, #fff); font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .12);
}
.dfx-effects { display: flex; flex-wrap: wrap; gap: 6px; }
.dfx-opt-sample { display: flex; gap: 6px; margin-top: 2px; }
.dfx-opt-sample span {
  height: 20px; flex: 1 1 0; border-radius: 6px;
  background: color-mix(in srgb, var(--dfx-brand) 12%, transparent);
}
.dfx-opt-sample::after { content: ""; flex: 1 1 0; }
.dfx-effect {
  padding: 6px 12px; border-radius: 999px; font: inherit; font-size: 12px; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .12)); background: transparent; color: inherit;
}
.dfx-effect:hover { background: var(--dsw-alias-bg-layer-3, rgba(0, 0, 0, .05)); }
.dfx-effect[aria-pressed="true"] {
  border-color: transparent; background: color-mix(in srgb, var(--dfx-brand) 13%, transparent);
  color: var(--dfx-brand); font-weight: 600;
}
.dfx-effect:disabled { opacity: .45; cursor: default; }
.dfx-opt-foot { display: flex; justify-content: flex-end; padding: 12px 18px 16px; }
.dfx-about {
  width: min(400px, calc(100vw - 40px)); padding: 0; gap: 0; overflow: hidden; border-radius: 22px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08));
  background: var(--dsw-alias-bg-layer-1, #fff);
  box-shadow: 0 1px 2px rgba(16, 32, 64, .06), 0 18px 48px rgba(16, 32, 64, .18);
  animation: dfx-about-in .18s cubic-bezier(.2, .8, .3, 1);
}
@keyframes dfx-about-in {
  from { opacity: 0; transform: translateY(6px) scale(.985); }
  to { opacity: 1; transform: none; }
}
.dfx-about-head {
  position: relative; padding: 26px 22px 22px; text-align: center;
  background:
    linear-gradient(180deg, rgba(59, 108, 246, .10), rgba(59, 108, 246, 0)),
    radial-gradient(120% 90% at 50% 0%, rgba(59, 108, 246, .14), transparent 62%);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--dfx-brand) 9%, transparent), transparent),
    radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--dfx-brand) 16%, transparent), transparent 62%);
}
.dfx-about-close {
  position: absolute; top: 14px; right: 14px; width: 28px; height: 28px; padding: 0;
  display: grid; place-items: center; border: 0; border-radius: 8px; cursor: pointer;
  background: transparent; color: var(--dsw-alias-label-secondary, #5c5c5c);
  transition: background .12s ease, color .12s ease;
}
.dfx-about-close:hover {
  background: rgba(127, 127, 127, .16);
  color: var(--dsw-alias-label-primary, #1b1b1b);
}
.dfx-about-badge {
  width: 72px; height: 72px; margin: 0 auto 14px; display: grid; place-items: center; border-radius: 18px;
  background: rgba(255, 255, 255, .96);
  border: 1px solid rgba(255, 255, 255, .9);
  box-shadow: 0 1px 0 rgba(255, 255, 255, .9) inset, 0 6px 14px rgba(24, 44, 92, .10), 0 18px 32px -12px rgba(24, 44, 92, .30);
}
.dfx-about-name {
  margin: 0 0 10px; font-size: 22px; font-weight: 680; line-height: 1.15; letter-spacing: -.01em;
  color: #16327a;
  color: color-mix(in srgb, var(--dfx-brand) 62%, var(--dsw-alias-label-primary, #10233f));
}
.dfx-about-version {
  display: inline-flex; align-items: center; justify-content: center; padding: 7.5px 11px 6.5px;
  border-radius: 999px; line-height: 1;
  font-size: 12px; font-weight: 600; letter-spacing: .01em; font-variant-numeric: tabular-nums;
  color: var(--dfx-brand);
  background: rgba(255, 255, 255, .72);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 50%, transparent);
  border: 1px solid rgba(59, 108, 246, .16);
  border: 1px solid color-mix(in srgb, var(--dfx-brand) 18%, transparent);
}
.dfx-about-body {
  display: flex; flex-direction: column; gap: 16px; padding: 18px 20px 16px;
}
.dfx-about-blurb {
  margin: 0; text-align: center; font-size: 12.5px; line-height: 1.6;
  color: var(--dsw-alias-label-secondary, #5c5c5c);
}
.dfx-about-rows {
  display: flex; flex-direction: column; overflow: hidden; border-radius: 14px;
  background: rgba(127, 127, 127, .045);
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .07));
}
.dfx-about-row {
  display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 11px; align-items: center; padding: 10px 12px;
}
.dfx-about-row + .dfx-about-row { border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06)); }
.dfx-about-ico {
  width: 30px; height: 30px; display: grid; place-items: center; border-radius: 9px;
  background: rgba(59, 108, 246, .12);
  background: color-mix(in srgb, var(--dfx-brand) 12%, transparent);
  color: var(--dfx-brand);
}
.dfx-about-text { min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.dfx-about-label { font-size: 10.5px; letter-spacing: .02em; color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-about-value {
  font-size: 12.5px; line-height: 1.4; color: var(--dsw-alias-label-primary, #1b1b1b);
  word-break: break-all; user-select: text;
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
}
.dfx-about-value--text { font-family: inherit; font-size: 13px; }
.dfx-about-link {
  color: var(--dfx-brand); text-decoration: none; cursor: pointer;
  border-bottom: 1px solid transparent; transition: border-color .12s ease;
}
.dfx-about-link:hover { border-bottom-color: currentColor; }
.dfx-about-foot {
  padding: 12px 20px 14px; text-align: center; font-size: 11px; letter-spacing: .02em;
  color: var(--dsw-alias-label-tertiary, #9a9a9a);
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .06));
}

/* Unified preview + properties: compact summary cards, with an optional full details grid. */
.dfx-preview-props { flex: 0 0 auto; padding: 9px 12px 11px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .08)); }
.dfx-preview-props-head { display: flex; align-items: center; justify-content: space-between; min-height: 18px; margin-bottom: 6px; }
.dfx-preview-props-title { color: var(--dsw-alias-label-tertiary, #8f97a1); font-size: 10px; font-weight: 650; letter-spacing: .08em; text-transform: uppercase; }
.dfx-props-toggle { display: inline-flex; align-items: center; gap: 2px; height: 20px; padding: 0 4px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-tertiary, #8f97a1); font: inherit; font-size: 10.5px; cursor: pointer; }
.dfx-props-toggle:hover { color: var(--dsw-alias-label-primary, #1b1b1b); background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 6%, transparent); }
.dfx-props-toggle svg { opacity: .8; transition: transform .14s ease; }
.dfx-props-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
.dfx-props-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 0; }
.dfx-prop-item { min-width: 0; margin: 0; padding: 6px 8px 7px; border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 8%, transparent); border-radius: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 4%, transparent); }
.dfx-prop-item--wide { grid-column: 1 / -1; }
.dfx-prop-label { display: flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-tertiary, #8f97a1); font-size: 10px; line-height: 1.2; }
.dfx-prop-label svg { flex: 0 0 auto; opacity: .7; }
.dfx-prop-value { margin: 2px 0 0; color: var(--dsw-alias-label-secondary, #5a616b); font-size: 11.5px; line-height: 1.4; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }

.dfx-preview--unified .dfx-preview-foot { flex-wrap: wrap; gap: 6px; padding: 8px 12px 12px; border-top: 0; }
.dfx-preview--unified .dfx-preview-body + .dfx-preview-foot { border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, .07)); }
.dfx-preview--unified .dfx-preview-attach { flex: 1 0 100%; justify-content: center; height: 32px; border-radius: 9px; font-size: 12.5px; font-weight: 600; }
.dfx-preview--unified .dfx-preview-foot > .dfx-pill:not(.dfx-preview-attach) { flex: 1 1 0; justify-content: center; height: 30px; border-radius: 9px; }
.dfx-preview-gallery { display: flex; flex-direction: column; gap: 8px; }
.dfx-preview-gallery-cover { box-sizing: border-box; display: grid; place-items: center; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; padding: 3px; border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 18%, transparent); border-radius: 14px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 5%, var(--dsw-alias-bg-layer-1, #fff)); box-shadow: 0 10px 26px rgba(15, 23, 42, .12); color: var(--dsw-alias-label-tertiary, #8f97a1); }
.dfx-preview-gallery-cover img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 10px; }
.dfx-preview-placeholder { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; width: 100%; height: 100%; min-height: 260px; padding: 28px 20px; border: 1px solid color-mix(in srgb, var(--dfx-kind, var(--dsw-alias-label-tertiary, #8f97a1)) 17%, transparent); border-radius: 14px; background: radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--dfx-kind, var(--dsw-alias-label-tertiary, #8f97a1)) 11%, transparent), transparent 45%), color-mix(in srgb, var(--dfx-kind, var(--dsw-alias-label-tertiary, #8f97a1)) 4%, transparent); text-align: center; }
.dfx-preview-placeholder-icon { display: inline-flex; align-items: center; justify-content: center; width: 92px; height: 92px; border-radius: 24px; background: color-mix(in srgb, var(--dfx-kind, var(--dsw-alias-label-tertiary, #8f97a1)) 13%, transparent); box-shadow: 0 10px 24px color-mix(in srgb, var(--dfx-kind, var(--dsw-alias-label-tertiary, #8f97a1)) 14%, transparent); }
.dfx-preview-placeholder-text { color: var(--dsw-alias-label-tertiary, #8f97a1); font-size: 11.5px; font-weight: 500; letter-spacing: .01em; }
.dfx-preview-gallery-thumbs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.dfx-preview-gallery-thumb { box-sizing: border-box; height: auto; aspect-ratio: 4 / 3; min-width: 0; padding: 2px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 16%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 4%, var(--dsw-alias-bg-layer-1, #fff)); cursor: pointer; opacity: .94; }
.dfx-preview-gallery-thumb:hover, .dfx-preview-gallery-thumb.is-on { border-color: var(--dfx-brand, #3b6cf6); opacity: 1; box-shadow: 0 0 0 2px color-mix(in srgb, var(--dfx-brand, #3b6cf6) 22%, transparent); }
.dfx-preview-gallery-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 7px; }

/* Unified preview toolbar: a soft track and matching rounded action pills. */
.dfx-preview--unified .dfx-preview-meta { height: 40px; gap: 8px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 2%, transparent); }
.dfx-preview--unified .dfx-preview-meta .dfx-meta-item { font-size: 11px; letter-spacing: .015em; }
.dfx-preview--unified .dfx-preview-meta .dfx-seg { margin-left: auto; gap: 1px; padding: 2px; border: 0; border-radius: 9px; background: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 7%, transparent); }
.dfx-preview--unified .dfx-preview-meta .dfx-seg-btn { height: 24px; padding: 0 11px; border-radius: 7px; line-height: 24px; font-size: 11.5px; transition: background .12s ease, color .12s ease, box-shadow .12s ease; }
.dfx-preview--unified .dfx-preview-meta .dfx-seg-btn--on { background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-primary, #1b1b1b); font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, .1); }
.dfx-preview--unified .dfx-preview-meta .dfx-seg + .dfx-pill { margin-left: 0; }
.dfx-preview--unified .dfx-preview-meta .dfx-pill { height: 28px; padding: 0 11px; gap: 5px; border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent); border-radius: 9px; background: var(--dsw-alias-bg-layer-1, #fff); color: var(--dsw-alias-label-secondary, #5c5c5c); font-size: 11.5px; font-weight: 500; box-shadow: 0 1px 2px rgba(0, 0, 0, .04); }
.dfx-preview--unified .dfx-preview-meta .dfx-pill:hover { border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 35%, transparent); color: var(--dfx-brand, #3b6cf6); background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 5%, var(--dsw-alias-bg-layer-1, #fff)); }


/* Glass immersion: the bar is the one glass sheet. Inner chrome stays quiet at rest. */
.dfx-root.dfx-glass-strong .dfx-bar {
  box-shadow: inset 0 1px 0 var(--dfx-glass-edge), 0 10px 28px rgba(15, 23, 42, .08);
}
.dfx-root.dfx-glass-strong .dfx-crumbs,
.dfx-root.dfx-glass-strong .dfx-search,
.dfx-root.dfx-glass-strong .dfx-viewswitch {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  transition: background-color 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}
.dfx-root.dfx-glass-strong .dfx-crumbs:hover {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 8%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-crumbs--edit,
.dfx-root.dfx-glass-strong .dfx-crumbs--edit:hover {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 16%, transparent);
  border-color: transparent;
  box-shadow: inset 0 0 0 1.5px var(--dsw-alias-border-brand, #3b6cf6);
}
.dfx-root.dfx-glass-strong .dfx-search:hover {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 5%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-search:focus-within {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 12%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 16%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-viewswitch:hover {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 4%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-crumbs,
.dfx-root.dfx-glass-strong .dfx-search {
  box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 13%, transparent);
}
.dfx-root.dfx-glass-strong .dfx-viewswitch .dfx-navbtn--active {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 14%, transparent);
  color: var(--dfx-brand, #3b6cf6);
}
.dfx-root.dfx-glass-strong .dfx-viewswitch .dfx-navbtn--active:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 20%, transparent);
  color: var(--dfx-brand, #3b6cf6);
}


/* Glass grouped-grid: the chips use the glass material instead of solid white. */
.dfx-root.dfx-glass-strong .dfx-rows .dfx-group--grid .dfx-row--grouped {
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) var(--dfx-glass-tint), transparent);
  border-color: var(--dfx-glass-hair);
  box-shadow: inset 0 1px 0 color-mix(in srgb, #fff 55%, transparent), 0 4px 12px rgba(15, 23, 42, .04);
}
.dfx-root.dfx-glass-strong .dfx-rows .dfx-group--grid .dfx-row--grouped:hover {
  background: var(--dfx-kind-soft);
}
.dfx-root.dfx-glass-strong .dfx-rows .dfx-group--grid .dfx-row--grouped.dfx-row--sel {
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 14%, transparent);
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 34%, transparent);
}


/* Softer 静光 palette: a light cool-white veil lifts and desaturates the baked background. */
.dfx-root.dfx-glass-strong.dfx-wall-still::before {
  background:
    linear-gradient(118deg, rgba(245, 248, 253, .26), rgba(245, 248, 253, .30) 50%, rgba(251, 247, 240, .24) 100%),
    var(--dfx-wall-bg);
}


/* Non-still glass wallpapers get the same frosted grain, soft diagonal light and quieter sheen as 静光. */
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) {
  --dfx-glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, .16), rgba(255, 255, 255, .025) 42%, rgba(255, 255, 255, 0) 82%);
}
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night)::before {
  background:
    var(--dfx-glass-noise),
    linear-gradient(124deg, rgba(255, 255, 255, .10) 0%, rgba(255, 255, 255, .015) 19%, transparent 34%, transparent 80%, rgba(255, 255, 255, .04) 91%, transparent 100%),
    var(--dfx-wall-bg);
}


/* Non-still glass: directional specular rim (bright top-left, quieter bottom-right). */
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) .dfx-headcard,
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) .dfx-side,
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) .dfx-listpane,
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) .dfx-preview,
.dfx-root.dfx-glass-strong:not(.dfx-wall-still):not(.dfx-wall-night) .dfx-foot {
  border-top-color: rgba(255, 255, 255, .68);
  border-left-color: rgba(255, 255, 255, .34);
  border-right-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 10%, transparent);
  border-bottom-color: color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 20%, transparent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, .70),
    inset 1px 0 0 rgba(255, 255, 255, .16),
    inset -1px 0 0 rgba(255, 255, 255, .04),
    0 10px 26px -16px rgba(15, 23, 42, .22);
}


/* 暗夜: a deep navy baked wallpaper, using the same full-bleed approach as 静光. */
.dfx-root.dfx-wall-night {
  --dfx-wall-bg:
    linear-gradient(158deg, rgba(78, 84, 102, .76), rgba(57, 63, 81, .76) 100%),
    url("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCAGsAvgDASIAAhEBAxEB/8QAGgABAQEBAQEBAAAAAAAAAAAAAAECAwQFCP/EACIQAQEBAQACAQUBAQEAAAAAAAABEQIDEhMEITFBUWEUgf/EABkBAQEBAQEBAAAAAAAAAAAAAAABAgMEBf/EABoRAQEBAQEBAQAAAAAAAAAAAAABEQISITH/2gAMAwEAAhEDEQA/APzphhqa9uOOrh+E0tMNXUtQMNLWK0ziWJoqYpiaqKVrF1llsxU1jDGsLETWcTGsMQ1nExsBnD9tGasGcJG5FyKaxiWOmJhhrnYmOmGGGuc5X1bxcE1jEbsTBdZ00xcDUFwkRdZxZGsWRMTWcMawww1nDGsMMNSQqwE1imNYYGmI1hgayYuLIGpOVnLWKLqYY1iaq6xYnq3TGl1icrjWFSrrJpRMZ1KLhhhofowwxdBcBdRGjA1nBrFxDWcMaxcajHTnYY3ieokiSL6t88teqNxzwxu8oNSspY1hjJaxiyriKxaX7k/Bi4zYSs+rpxwvM105iQpz42/TG+cW2Y7csWOHfLh1Hp7cOm0kc7CRrBzrciYmN4Yi2sDeCpqaag1iel01Aw9KuI0YnpMRpkvJ6EVDE1ZTUFw1dENMNUBnE0SlExdQawwxZWSNY1OVwtZW1ucJeVxnXO1NavLOGGroLhhqDU5LyYayFQw0wxcMMNTFxcQxdFRTymiLUPJoAeU0TFEsXUxcXFTDWcGqhhrOKUMNXTUDF1dS0XFw1lqHq1OVxdRHTEsMXWMJFoYzaZDD8rDE1MMWRUxrWMGqmph6QXSmHpP2sRYYehQMNCQWC61zI0zKai6VnFqIauJY1his3pixMbxMXGdZhi41Iliypz9m5TEqY3rXvh8jnU1uJrd61m/cjWNGsWJjpYzjFX0SCxBi0AE1yMUdU1MUANWVFgAIIalUXDUFxKhpqppqGqEgYiwC0xZVTSQwxdJXTmueLLhia7RKxOlvRiM9Rixu1mmDMbjLUXBuQ6hKnVTBixMatSmCLgGKCxVwZMWxFxEUDAMXDDBGpExYmKuJV1m1MFZqwwwSTWvUkbkMGPVLy7YzYYrE5a9WpGjBz9RusVMVdZtS1nVkFtTUFxKsbjEalMSNH5T2NMaSstGJiMri2BgigYABhKAJi6av5RrlMVZza1OK1zHXmRMHKeM+N6JJEshIzXnvDN5d+o59NyMufqv4W1LUsJTUqah5L0Alq4zOljWsEpjWt6lNS1MPSwQTyaogYMCjaoKUESqlATVRYVQhBCFUqDOLIuLIgmLOXTnl058etRrHD0WeN6+fDrc8AzY8k8LXxPZPFInXEi4zdeK+PGLzj1dyOPSEcb9kb6Y0bxU0tTfuGLpqJaGNexrDUEEaSwCVdZIYrS6zoYKampoYurrKmmNSqzKsDFCCiVNEMGo1GY0CxqVjTTB09mOuk9mbTBudNTpxla1FbvTNuolRVsTDSLAwxU1pKmJ+GolgiSrpi4NJGpWVTGWkJSmAAYCarJiWrpqCYSq1KyaY3Hbnp0nkjzTpr2TGo9PyJfI8/unszIldevIxe2LU/Lcc617JoDImiERrdEiqsgmLhhjeKWiVcSxRBnFUQMRNNZ0lMGtVldMBKupTBDAQAAFQFaixldFjrzXbjqPLOm+ezXWY93FjrOo8PPlb+YS49XXcjj5PK4deZy68mq52Onfkcr1rF6Z9ipjVQlWpFRMKNmgDNExYURmrEARMUxVEwsVZGhjDG7EsSrGVQ1lWhF1qJV0TQoAILq6zpojWpammgmn5FiqYAYABhoqAa0hqqJUWoAAAAAuoAACDTK6lWKJpqKBoCoVBdX/1UixDTBUolABkSqlAipFUDQU01lplQWIsRVAQcosXDAWCGguoAABQARQABdQ0U1ZWdUX01Ol92ATWvZLdSoGqmKuFSpFQIgA0ACUAWIImqgNaIKNRZWdNUarN/AUpEqYpjKhi4NRKSABABBABAABYixrFADAAMA0RBVSBotQDQANAA0ADQANQA0ANNQ0DQNWs1agutRYwuorWjKwKoAglVKIRUiqAADLTKgsRYCgIMmpqauKqVNN0wUgQwUBKQARSoUAAEDCKqJihUEDDBTWtQ1BdNTTVgVP2aRoUBKLAgGIYuJguLIuIIYItRYlFRYUgCMqqCtQqCgRBQGVXEEFTTQUBdAA0ADQARKAAVCgAAAAosQ3AaqJKogmNICC4uBjIti4GOdqxbCQUFxMFWLUi6FQAQAVIogK0AgIoCAggAJrKVcFaZWGEUUgQFAZqwARUoUEABFgQUAAAMZqCYuGCxMMXDFjWJhFSfloxQEpiwIqhhiiIyFRAtT7rSBRYiwIIpiCKIsFENUiiAq6hoIliwXBABAAAANAA1KALolChoAGgAKJVDRI1EDUa1E0FjSsytSiri5GdXQSxmNWsaDWGEaUYFqfsSgAABiQAVWk0qMi6aggtSpRWaACAmmo6KlNFAAFCBQKFRGaRYYACaCgCGEBRSVAxWktBnF/DRcME9IKmLp6TRUxdPSykSKrWtRUhqBWaWpaMmrEIkGsAVqCouipUUwMQXBYlQrWGKyxhG8TARdQEUBkSgCgCIq59k0FATQBL+VUAAiwwgNGJVSjNBARRIsFAAXTUElABQ1rWV1QqLqICaqAoCgqGmi1F/SAGiVBRF0QoAIKI0gqUABRYECgUKiJFTcN0BKq4DMUBdAABcJGomiw9V9auJqDXqep5X4yNeqetTyfEqNZUxMT4gYBpq6gLCoojSLIsCAAqAJ+xVXEbgqYLmpggmlZ00xtCUNMMTGsDTGUWoqBn3FxBBrDAZUsRCgJRC/lUVQAFiwAUSqDLOGNARlVRSgCVABmAA3ATVRFXRIoCKgKl/KpQNVDU0UA0EqpQCRZBUAAA01GgNS0FwxFUCLiBUpaVKIfkIoAAGLhoiJSS1ZNdvF4tZ1qRnnx2unPgt/T2eH6ff09XH0s/izovL50+nv8AGp9Nf4+rPppn4an08/jpK53mvk/8t/i/8t/j60+ni/BGth5r5H/Lf4zfpr/H2L4J/GOvBP4F5r418Fn6Y68WPrd+CPP5PDgxZXzbxjHUevycY8/cYrpy5xFTGWiKipWjTQIaakqpGmV0wUUXUNFalVmU1KJWa0WAzrUqYQaai4ct+pCuViOnUYrbLOnslERuVdYlxd1BbWdLQpTQEQNBQ00AXTQFF1ARdNQFi6yopYn3PupjNZxF0qJDDV1MG4YpgIphRKBoAGgsKGAM4CRakMFAMABpAAEARoSqQBTBRUAKlSrUqoRUigAAmrKmLErpzy3xPu9v0/MuPFzXp8Pkxxrtzy+v4eZj0c2R87x/UZG79V/qStXiPffJIz80fN6+r/1zv1f+teqz5j6t88T/AKJ/XyL9Vf6z/wBV/qTurOY+vfqIzfqJ/Xyv+m/1m/U3+tzosj6nXmlefyeSV4v+n/WevPv7b9OPXMdfL1ry91evJrF61GMZABIqKjIAQ0SKkaFXUNFi6gAABpq6hphFpIS6sGo1y3v2c4t6IWr1XK1eumWmNFwkawNYo1YylNAEoAIACgACgAAlEXTUBuKusmqta01NTURaYmtSsmGJY1rNahgAMiVUoAACxFgAC4FSLUhgoCYAAgACALWgBkNNAgaAoAKIoIAAAAsqx056xy1fZnHSdV6Pms/bN89/rjbUtp5W910vlqfJXMPLPqt+9PaskPJ6rV6S9UqGJ6PansmGBqyqkXWozQNNEADDFxF1KEgGmgJV1KAaAhpoCgALF1NNGl0tTUEEVNExqNaxF1NFtYLUTRdVIpqACwAFABAAVTQAAAACgAyEVIuirqGmqgGmqCVdSqAALgAACIAAAAAJQATRAHSqAMAAAAoAAAAAARKsKgyq/lMGtNVMPuGtfZE+5AikCAqLWdGVE00aUSKpgAGCoBipVSgACBQogAIACwAAAFAASotSoi6JFwEpCwQaEis6ADcMAFTABFwAUAAAAACgAgAAAAAKAAAAKAFABAAAAABAABAFUAMABAAIACiU0qA0AAAgGgGmgCgAsAAExQZTDFBoAVQATQANEtVKBqstCCarIi6qRRAAWAAAAqUhSFVUxRllMUGgTFGaADGgA3AAbABAAAAAAAAAAMAAwADAAQAAAANAUppoCCpFAAAAMABcEASKAKACUAEgAKJUWoDQAACAAMgAsABsAQAFZAFaABLQATQANEqpQlRploUTFBBFZEXTUBYumoA0IoqUhSJVUBIyANgA59AAwoA6cgA2ACgAygipQNNQBdVloAAAAAAABAAAAAAWFABCKkUAAABQABMRqssEKauaerUarKxfU9VxmUTVvKXlMWioLGdDCmq1FE0ZaURRAAZoAiCVUoummoILqstAAGiU0qNQF1AWKRFiKoCMpiga1ABpcExRpKlRaiMgArQipoiLURV01ARdNQNF01BBdNQZsVVRWoADcQAaVNNQZRdQEAABploAAEppUBoAAAAAAAABQAAAQNNBA01KgNaMgN1JzrUmuvHj1NdJwzz4254tejjxO3PiWVOuXinh/wAPhe/4ol8cjWuOPDfEx148e3rmRw8kha08vXLFde3KppIgGrrQJpqK1FSKIACACIJVSoSIANYNMtBgAGJUWosZABqCxFgqgJjAANQAajQA0zUqLUZrIAmrF1WVTRUVKaqACAAABgAAqooAC6CKGjICgAAAA0y0AACVFqA0AAAAAAAAAoAAAIAACFMQAwB6OeHfx8EkdeI4a985deOXSfZjmr101Kx3yt6jHXcY67xx78jWvNeWu/I83fZ325XpqVLE6uubVrKpgYCaGGAqrFBWQBBNNKiC6gQWAAouoAumoAAKzQAWC6gC6agYlXTUDFi6agrS6agM1dQEZAEWLhgoCKlRYgAACwAFAAF01ARYqRUABJBMMUbEwqpQQABdQBdNQBfyYRQAAAAAAAAAAAAAAAFABAAB7J06+OuEdeK4+XvnT0yp1WJ0z12s5Y76Z76cOq3305dVqcvNax1XPqt9Vzv3aw1BcRmoB+xkFiLG4igKgACVARoICAAqaABoAGgAyAK1ABQAGQAagANACM0AVkACKqKmKJVSpViAMqANQAGgAKlAERYqRVwADAAASqlBAAAAAAWKkUAAAAAEoAgCqysKKAQAFABQAQAAeqVvmuE7dOemHqtdtZqTpdVy6usdRy6jvXPrldc7zXDqMfd3vDN8aklcvujpeGbylgyNTitzx3+M4uOci47TxUvjbkc+nLErpeWLyYkrOmmIy1KAM1oARQAQXEaUTDFFVMMUaZTBRBBQEwqpVEAAARQAQAAABVRQAATDFDBMFEVMMUVm1KiopAAaguoC4umoDK6agC6IAALgLiNAmGKAn4NKhRdNQY0aEVYCVUrcgi4jSUTFBAAXAAUAAAEABBZW50xI1Iy3rpOlnbmRGo7TrW+edcua68dM67c8xr4068bpOoW61zTrmPN1wk8Wu9hJGrXLyxz4XXnwf43xjrzYmtTlz+CM9eB6pYz1Y1K5d8vF14XHvx49veOHkxpxx4+ucYrt249JWogDOKAJjQAYDTLSgAoACACIAEBKqVVQAoAIACUAFAAFVFAAAAAARQBWaiKipAAagALQAZAEABQAUGmWigAaJUWolABkVUVYCVUrWiNMtAAIAC6ABoAGgAgAA9Hxf4nxvbfGzfGPR4eS8J6vTfGzfGzUzHGRZcdPRPRmxqUnVbnTHrh+EjW61ej2c9Xn7lqY6c9V256rlxy7c8prpIvtWeu63jn01K5dxjrty76b7ce3SV57HPr7udjdSw0xzXFxZBcZwxrEqCYVUoItqLQNNQUNXWVEXRFjNDTUCKuiDQAFMAEMAEpiwwiqYmGKBgAGAAAAQTVSoppqCs1dQFZABqAAtABlcMUQTDFATDFFExQAABDFEEwxQABQRRNExQAAUAAQ1UwDTTDAIqKAAD7CYzqyuHt9G8nql5X2PZPTneWbwzeG7Ymw9J4YvDHXLtsZ6WUsxwvOE+y9VzveDDvO8bnljx/Ivv8A6jrK9V8rN8jz+66srn06XrWOvuJa6SuWOfX2Ytb7rlV0xdXWFhpjes0E1mwSqlTURai1rRAF0RUUBYixmiALAAUAFqgCAAlFipFUAAAAAAABBKqVFQBWaAKyADUABaADLQDIAKAAACgAUAGQAbgAJQAZoAEABoAABDQUTTQURQAAfTNaxmx5/L3zpL0zeysdHkvS3yJ8jl1WL0YxO3pnkS9uE7X2XF6ur305dVq1mtzlx6uMaspYYt5ZnbcbjnzHXmMY6bqs9OkjHbcjFrj0xrXTKpqaSrhiGmmmCVKagIgAoAKGAKAAC4KsERRVMMUBMRpkQBcRNFTFRNADTQA00ANNAFUSqlakEAXAARMAEVcMIoJhiggAgAIAJVgaagoumoCLqpFQAF0AAADAAMAAAAEMUBMMUBFAUAUfT9jdYixyx3lKx1G8rN5MZ66cenKu3fLl1yYxOmdWbVnO128fh1Y6uc4tanht/T2eP6ff078/TT+Nxz6j5nw3+L8F/j6V8En6Zvikbc3gng/xr48ezrmRy7kjFjpK89mOXddfJcefuphrPTH7aSwNTTTDEDUtXExKGmmGJiGmmGLgaaYYuBppi+piJqa16nqokXWpyeqjA36k5Bgb9T1F1hca9VwZtYxTEozqiRUWAAoAAAAAsUSqlaggCUAEAAFipFAAAAKADNBKqVYIAqUAEWKkVAAAAUAAAAAAAAAAAAABQBR9Kcuk4Tl25jnHoxz+Nm8PRn2Y6jeOXbzd8ON4entxqVnmJxw9Xi4jjw9Hjc7Xq5j1ePmSOlsjlxV6qys9cs+TuPP35Gu64eSumuNid+Vx78p25dmmM9965ddLWKISqy3AF9SNRBnEsbZ6QZAgL6nq1y3ijn6L6OkjUgOU4X43ST7tZ9hHH4z43aRbIDj6L8brkWSA4/Gs8btJFyA4fGejtiWA5Xhm8O9jn0rNcLGK69MdKyxpqUStRdNQRprTUAXTUWAoIsDUBoAEoAMgAKoiwMUAgANVBFSshpqBAAaSgCIpqCDQACLfwlUNEX9AarLQCaqUDVSKAipQNEWAoAIFAf/Z");
  background: var(--dfx-wall-bg);
}
.dfx-root.dfx-glass-strong.dfx-wall-night::before {
  background: var(--dfx-wall-bg);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.dfx-root.dfx-glass-strong.dfx-wall-night {
  --dfx-glass-tint: 30% !important;
  --dfx-glass-pane: 36% !important;
  --dfx-glass-menu: 45% !important;
  --dfx-glass-foot: 26% !important;
  --dfx-glass-sheen: linear-gradient(180deg, rgba(255, 255, 255, .15), rgba(255, 255, 255, .04) 42%, rgba(255, 255, 255, 0) 86%);
  --dfx-glass-edge: rgba(255, 255, 255, .32);
  --dfx-glass-hair: rgba(255, 255, 255, .12);
  --dfx-glass-card-line: rgba(255, 255, 255, .11);
  --dfx-glass-glow-a: none;
  --dfx-glass-glow-b: none;
  --dsw-alias-label-primary: #e8f0ff !important;
  --dsw-alias-label-secondary: #b8c8de !important;
  --dsw-alias-label-tertiary: #8ea3bd !important;
  --dsw-alias-bg-layer-1: #142239 !important;
  --dsw-alias-bg-layer-2: #0e192b !important;
  --dsw-alias-bg-layer-3: #243751 !important;
  --dsw-alias-border-l1: rgba(255, 255, 255, .14) !important;
  --dsw-alias-label-brand: #8eb5ff !important;
  --dsw-alias-bg-brand-weak: rgba(112, 160, 255, .18) !important;
}
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-headcard,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-side,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-listpane,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-preview,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-foot {
  border-top-color: rgba(255, 255, 255, .32);
  border-left-color: rgba(255, 255, 255, .17);
  border-right-color: rgba(0, 0, 0, .22);
  border-bottom-color: rgba(0, 0, 0, .34);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, .24),
    inset 1px 0 0 rgba(255, 255, 255, .09),
    0 10px 26px -16px rgba(0, 0, 0, .5);
}


/* 暗夜: keep the accent type chips readable against the dark navy glass. */
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-kindtag {
  color: color-mix(in srgb, var(--dfx-kind) 58%, #f2f7ff);
}
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-kindtag--all {
  background: rgba(255, 255, 255, .06);
  color: #d5e0f2;
}
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-kindtag--all:hover { background: rgba(255, 255, 255, .10); }
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-kindtag--all.dfx-kindtag--on {
  background: color-mix(in srgb, var(--dsw-alias-label-brand, #8eb5ff) 16%, transparent);
  color: #dce8ff;
  border-color: color-mix(in srgb, var(--dsw-alias-label-brand, #8eb5ff) 48%, transparent);
}
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-group-icon,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-group-count {
  color: color-mix(in srgb, var(--dfx-kind) 55%, #eef5ff);
}


/* Glass toolbar labels use the same primary ink as dropdown menu items. */
.dfx-root.dfx-glass-strong .dfx-tool { color: var(--dsw-alias-label-primary, #1b1b1b); }


/* Font-style palettes declare label tokens directly on menus, so repeat the
   暗夜 palette on popup descendants too (the root !important would otherwise be overridden). */
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-menu,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-popup,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-overlay .dfx-dialog,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-glass-picker-pop,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-term-text-pop,
.dfx-root.dfx-glass-strong.dfx-wall-night .dfx-term-hist {
  --dsw-alias-label-primary: #e8f0ff !important;
  --dsw-alias-label-secondary: #b8c8de !important;
  --dsw-alias-label-tertiary: #8ea3bd !important;
}




/* ── filename-first list: names get the row; 修改时间 / 创建时间 stay columns ── */
.dfx-head--file-first { grid-template-columns: minmax(0, 2fr) repeat(3, minmax(120px, .78fr)) !important; gap: 8px; }
.dfx-head--file-first > .dfx-headcell:nth-child(n+2) { justify-content: flex-start; text-align: left; }
.dfx-head--file-first .dfx-col-resizer { display: none; }
.dfx-listpane--with-preview .dfx-head--file-first { grid-template-columns: minmax(0, 1fr) 120px !important; }
.dfx-listpane--with-preview .dfx-head--file-first > .dfx-headcell:nth-child(2),
.dfx-listpane--with-preview .dfx-head--file-first > .dfx-headcell:nth-child(4) { display: none !important; }
.dfx-row--file-first { grid-template-columns: minmax(0, 2fr) repeat(3, minmax(120px, .78fr)) !important; gap: 8px; height: 46px; padding: 5px 14px; box-sizing: border-box; }
.dfx-density-comfortable .dfx-row--file-first { height: 56px; padding-top: 7px; padding-bottom: 7px; }
.dfx-density-compact .dfx-row--file-first { height: 36px; padding-top: 2px; padding-bottom: 2px; }
.dfx-row--file-first > .dfx-cell:nth-child(2), .dfx-row--file-first > .dfx-cell:nth-child(6) { display: none !important; }
.dfx-row--file-first > .dfx-cell:nth-child(3), .dfx-row--file-first > .dfx-cell:nth-child(4), .dfx-row--file-first > .dfx-cell:nth-child(5) { display: block !important; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.35; font-size: 12.5px; color: var(--dsw-alias-label-secondary, #6f6f6f); }
.dfx-listpane--with-preview .dfx-row--file-first { grid-template-columns: minmax(0, 1fr) 120px !important; }
.dfx-listpane--with-preview .dfx-row--file-first > .dfx-cell:nth-child(3),
.dfx-listpane--with-preview .dfx-row--file-first > .dfx-cell:nth-child(5) { display: none !important; }
.dfx-row--file-first .dfx-name { display: grid; grid-template-columns: 16px minmax(0, 1fr); column-gap: 8px; align-items: center; width: 100%; }
.dfx-row--file-first .dfx-name-icon { grid-column: 1; grid-row: 1 / span 2; }
.dfx-row--file-first .dfx-name-text { grid-column: 2; grid-row: 1; line-height: 1.35; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-row--file-first .dfx-name-text--dim { color: var(--dsw-alias-label-tertiary, #8f8f8f); }
.dfx-row--file-first .dfx-name-sub { grid-column: 2; grid-row: 2; display: flex; align-items: baseline; gap: 8px; min-width: 0; font-size: 10.5px; line-height: 1.35; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-row--file-first .dfx-name-submeta { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-row--file-first .dfx-name-subsnip { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfx-density-compact .dfx-row--file-first .dfx-name-text { font-size: 12.5px; }
.dfx-set-block--headingless { margin-top: 18px; }


/* Search is its own state; the guide pane replaces stale previews. */
.dfx-search-empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; margin-top: 8px; }
.dfx-search-empty-actions .dfx-pill:disabled { opacity: .5; cursor: default; }
.dfx-search-preview-body { display: flex; align-items: center; justify-content: center; }
.dfx-search-guide { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; max-width: 360px; padding: 24px 14px; text-align: center; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-search-guide-icon { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 16px; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 60%, transparent); box-shadow: inset 0 0 0 1px var(--dfx-rule, rgba(127,127,127,.13)); opacity: .8; }
.dfx-search-guide-title { font-size: 15px; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-search-guide-text { margin: 0; font-size: 12px; line-height: 1.65; }
.dfx-search-guide-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; }
.dfx-search-guide-chips span { padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f4f4f4) 70%, transparent); font-size: 10.5px; }

/* Empty search: the left column only explains; the right pane offers the two
   next steps once, as action cards. The compact chip row above remains for
   the pane-closed state where there is no guide pane to hold these actions. */
.dfx-search-preview-body--empty { align-items: flex-start; justify-content: stretch; padding-top: 12px; }
.dfx-search-guide--empty {
  box-sizing: border-box; align-items: stretch; justify-content: flex-start;
  width: 100%; max-width: none; padding: 22px 18px 20px; gap: 0; text-align: left;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 11%, transparent);
  border-radius: 13px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 28%, transparent);
}
.dfx-search-guide-kicker { font-size: 10px; font-weight: 700; letter-spacing: .1em; color: var(--dsw-alias-label-brand, var(--dfx-brand, #3b6cf6)); }
.dfx-search-guide--empty .dfx-search-guide-title { margin: 5px 0 3px; font-size: 19px; line-height: 1.25; letter-spacing: -.03em; }
.dfx-search-guide--empty .dfx-search-guide-text { margin: 0 0 15px; line-height: 1.7; }
.dfx-search-guide-actions { display: flex; flex-direction: column; gap: 8px; }
.dfx-search-guide-action {
  display: flex; align-items: flex-start; gap: 10px; width: 100%;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary, #1b1b1b) 12%, transparent);
  border-radius: 11px; padding: 11px 12px; text-align: left; font: inherit;
  color: var(--dsw-alias-label-primary, #1b1b1b); cursor: pointer;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 36%, transparent);
}
.dfx-search-guide-action:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #fff) 60%, transparent);
}
.dfx-search-guide-action:disabled { opacity: .6; cursor: default; }
.dfx-search-guide-action-plus {
  display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto;
  width: 24px; height: 24px; border-radius: 7px;
  background: color-mix(in srgb, var(--dfx-brand, #3b6cf6) 10%, transparent);
  color: var(--dfx-brand, #3b6cf6); font: 600 16px/1 var(--sans, ui-sans-serif);
}
.dfx-search-guide-action-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dfx-search-guide-action-copy b { font-size: 12.5px; font-weight: 630; }
.dfx-search-guide-action-copy small { font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #5c5c5c); }
.dfx-search-guide-clear {
  align-self: flex-start; margin-top: 14px; padding: 0; border: 0; background: transparent;
  color: var(--dsw-alias-label-secondary, #5c5c5c); font: inherit; font-size: 11.5px;
  text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
}
.dfx-search-empty--guided { padding: 34px 16px; gap: 8px; }
.dfx-search-empty--guided .dfx-search-empty-title { font-size: 15px; letter-spacing: -.02em; color: var(--dsw-alias-label-primary, #1b1b1b); }
.dfx-search-empty--guided .dfx-search-empty-hint { max-width: 340px; font-size: 12px; line-height: 1.7; }
.dfx-search-empty--guided .dfx-search-empty-meta { margin-top: 4px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #8b94a1); }




/* Glass mode: text previews sit directly on the glass like the JSON view,
   instead of keeping a white paper card in the middle of the pane. */
.dfx-root.dfx-glass-strong .dfx-pre {
  background: transparent;
  border-color: transparent;
}


/* Glass mode: the Excel/doc table header has no fill or blur, so it reads
   exactly like the rows below. The tablewrap is the scroll container here, so
   the header already scrolls with the table rather than sticking over it. */
.dfx-root.dfx-glass-strong .dfx-table th {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

`;

    /**
     * Build one icon element. Two kinds of artwork are supported:
     *   - a 24x24 stroke outline: an array of path data strings
     *   - supplied artwork: { viewBox, parts: [{ d, fill }] }, every part painted
     * @param {Array|object} artwork - path list, or { viewBox, parts }
     * @param {number|string} size - square edge in pixels ("100%" fills the box)
     * @returns {object} svg element
     */
    function icon(artwork, size) {
      if (Array.isArray(artwork)) {
        return h("svg", {
          width: size, height: size, viewBox: "0 0 24 24", fill: "none",
          stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round",
          "aria-hidden": "true", focusable: "false",
        }, artwork.map(function (d, index) { return h("path", { key: index, d: d }); }));
      }
      return h("svg", {
        width: size, height: size, viewBox: artwork.viewBox || "0 0 24 24",
        fill: "none", stroke: "none",
        "aria-hidden": "true", focusable: "false",
      }, (artwork.parts || []).map(function (part, index) {

        return h("path", {
          key: index,
          d: part.d,
          fill: part.fill || "currentColor",
          opacity: part.opacity,
          fillOpacity: part.fillOpacity,
          fillRule: part.fillRule,
          stroke: part.stroke ? "currentColor" : undefined,
          strokeWidth: part.stroke ? (part.strokeWidth || 1.6) : undefined,
          strokeLinecap: part.stroke ? "round" : undefined,
          strokeLinejoin: part.stroke ? "round" : undefined,
        });
      }));
    }

    /** Named icon shapes (arrays of SVG path data). */
    var SHAPES = {
      sun: ["M12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4", "M12 2.8v1.7", "M12 19.5v1.7", "M2.8 12h1.7", "M19.5 12h1.7", "M5.5 5.5l1.2 1.2", "M17.3 17.3l1.2 1.2", "M18.5 5.5l-1.2 1.2", "M6.7 17.3l-1.2 1.2"],
      drop: ["M12 3.2c2.7 3.7 5 6.3 5 9.3a5 5 0 0 1-10 0c0-3 2.3-5.6 5-9.3z", "M9.2 13.1c.2 1.4 1.1 2.3 2.4 2.6"],
      gradient: ["M4.2 5.5h15.6v13H4.2z", "M4.7 15.7 15.8 5.6", "M8.4 18.3 19.3 8.5"],
      opacity: {
        parts: [
          { d: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", stroke: true, strokeWidth: 1.5, fill: "none" },
          { d: "M12 3.5a8.5 8.5 0 0 1 0 17z", fill: "currentColor", stroke: false },
        ],
      },
      star: ["M12 3.6l2.6 5.4 5.8.8-4.2 4.1 1 5.9-5.2-2.9-5.2 2.9 1-5.9L3.6 9.8l5.8-.8z"],
      sidebar: ["M3.5 5.5h17v13h-17z", "M9.5 5.5v13"],
      branch: ["M6 3v12", "M18 9a9 9 0 0 1-9 9", "M15 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0", "M3 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0"],
      gitState: {
        parts: [
          { d: "M6.4 4.2h11.2a2.2 2.2 0 0 1 2.2 2.2v11.2a2.2 2.2 0 0 1-2.2 2.2H6.4a2.2 2.2 0 0 1-2.2-2.2V6.4a2.2 2.2 0 0 1 2.2-2.2z", stroke: true, strokeWidth: 1.55, fill: "none" },
          { d: "M12 14.4v-3.2", stroke: true, strokeWidth: 1.5, fill: "none" },
          { d: "M12 11.2 9.2 8.6", stroke: true, strokeWidth: 1.5, fill: "none" },
          { d: "M12 11.2 14.8 8.6", stroke: true, strokeWidth: 1.5, fill: "none" },
          { d: "M12 13a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9", fill: "currentColor" },
          { d: "M9.2 7.1a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9", fill: "currentColor" },
          { d: "M14.8 7.1a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9", fill: "currentColor" },
        ],
      },
      disk: ["M12 3.2a8.8 8.8 0 1 1 0 17.6 8.8 8.8 0 0 1 0-17.6", "M12 3.6v5.2", "M7.4 14.4h9.2", "M12 15.2a2 2 0 1 0 0 .01"],
      clipboard: ["M9 4.6h6v2.6H9z", "M7.6 6.2H6.2A1.6 1.6 0 0 0 4.6 7.8v11a1.6 1.6 0 0 0 1.6 1.6h11.6a1.6 1.6 0 0 0 1.6-1.6v-11a1.6 1.6 0 0 0-1.6-1.6h-1.4"],
      // Rail icon: a panel holding three rows, so it reads as a file list.
      // Rail icon: the folder, drawn 15.9 x 14.2 so it reads square next to the
      // other rail glyphs instead of the wide default folder.
      railFolder: ["M6 5.4h4.7l1.5 1.8h6.9a1.4 1.4 0 0 1 1.4 1.4v9.6a1.4 1.4 0 0 1-1.4 1.4H6a1.4 1.4 0 0 1-1.4-1.4V6.8A1.4 1.4 0 0 1 6 5.4z"],
      desktop: ["M3 5h18v11H3z", "M8.5 20h7", "M12 16v4"],
      globe: ["M12 3.2a8.8 8.8 0 1 1 0 17.6 8.8 8.8 0 0 1 0-17.6", "M3.5 12h17", "M12 3.5c2.7 3.2 2.7 13.8 0 17", "M12 3.5c-2.7 3.2-2.7 13.8 0 17"],
      doc: ["M7 3.5h7l5 5v12H7z", "M14 3.5v5h5"],
      download: ["M12 4.5v9.5", "M8.2 10.4L12 14.2l3.8-3.8", "M5 19.5h14"],
      picture: ["M3.5 4.5h17v15h-17z", "M9 9.6a1.3 1.3 0 1 0 0-.1", "M5.5 17l4.6-4.6 3.4 3.4 2.6-2.6 3.4 3.4"],
      // Beamed eighth notes: two stems, the beam on top and both note heads.
      music: ["M9 17.6V5.2l12-2.2v12.6", "M3.6 17.6a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0", "M15.6 15.6a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0"],
      movie: ["M3.5 5.5h13v13h-13z", "M16.5 10.2l4.5-2.6v8.8l-4.5-2.6"],

      folder: ["M3 7.5A1.5 1.5 0 0 1 4.5 6h4l1.8 2.2h8.2A1.5 1.5 0 0 1 20 9.7v7.8A1.5 1.5 0 0 1 18.5 19h-14A1.5 1.5 0 0 1 3 17.5z"],
      // Supplied artwork: 1024-grid, one translucent body behind the solid tab.
      folderFilled: {
        viewBox: "26.8 26.8 969.3 969.3",
        parts: [
          { d: "M85.333333 296.533333c0-37.688889 0-56.490667 2.986667-72.192a170.666667 170.666667 0 0 1 135.964444-136.021333C240.071111 85.333333 258.929778 85.333333 296.533333 85.333333c16.469333 0 24.746667 0 32.682667 0.739556a170.666667 170.666667 0 0 1 93.013333 38.570667c6.144 5.063111 11.946667 10.865778 23.637334 22.556444L469.333333 170.666667c34.816 34.816 52.224 52.224 73.045334 63.772444 11.434667 6.4 23.608889 11.434667 36.181333 15.018667 22.954667 6.542222 47.559111 6.542222 96.768 6.542222h15.957333c112.298667 0 168.504889 0 204.970667 32.853333 3.384889 2.986667 6.570667 6.200889 9.557333 9.557334C938.666667 334.904889 938.666667 391.082667 938.666667 503.381333V597.333333c0 160.910222 0 241.351111-50.005334 291.328C838.684444 938.666667 758.243556 938.666667 597.333333 938.666667h-170.666666c-160.881778 0-241.379556 0-291.328-50.005334C85.333333 838.684444 85.333333 758.243556 85.333333 597.333333V296.533333z", fill: "#4096FF", opacity: ".5" },
          { d: "M853.333333 266.154667c0-12.714667-0.227556-20.252444-1.080889-26.88a128 128 0 0 0-110.193777-110.165334c-8.334222-1.109333-18.204444-1.109333-38.058667-1.109333h-277.845333c4.949333 4.437333 10.524444 9.984 19.712 19.2L469.333333 170.666667c34.816 34.816 52.224 52.224 73.045334 63.772444 11.463111 6.4 23.608889 11.434667 36.209777 15.018667 22.926222 6.542222 47.530667 6.542222 96.768 6.542222h15.928889c75.946667 0 126.151111 0 162.048 10.154667zM522.666667 426.666667a32 32 0 0 1 32-32H768a32 32 0 1 1 0 64h-213.333333A32 32 0 0 1 522.666667 426.666667z", fill: "#4096FF" },
        ],
      },
      // The supplied app icon (purple folder), normalised like the rest: long edge at 88%.
      appIcon: {
        viewBox: "26.8 26.8 969.3 969.3",
        parts: [
          { d: "M566.8864 236.288C464.4352 178.944 480.768 112.64 412.5184 112.64H293.376c-106.7008 0-193.1776 86.4768-193.1776 193.1776v236.3392h466.688V236.288z", fill: "#7A7AF9" },
          { d: "M737.4848 911.2064H302.1312c-111.5648 0-201.984-90.4192-201.984-201.984V438.272c0-111.5648 90.4192-201.984 201.984-201.984h435.3024c111.5648 0 201.984 90.4192 201.984 201.984v270.9504c0 111.5136-90.4192 201.984-201.9328 201.984z", fill: "#CCDAFF" },
          { d: "M713.6768 674.1504H321.3824c-26.5216 0-47.9744-21.504-47.9744-47.9744 0-26.5216 21.504-47.9744 47.9744-47.9744h392.2944c26.5216 0 47.9744 21.504 47.9744 47.9744 0 26.4704-21.504 47.9744-47.9744 47.9744z", fill: "#7A7AF9" },
        ],
      },
      // Anything the classifier does not recognise.
      fileOther: {
        viewBox: "-27.8 -27.8 1080.7 1080.7",
        parts: [
          { d: "M109.735331 854.410158A132.966758 132.966758 0 0 0 242.702089 987.376916h538.595822A132.966758 132.966758 0 0 0 914.264669 854.373588V307.183929L643.650255 36.569515H242.702089A132.966758 132.966758 0 0 0 109.735331 169.536273v684.873885z", fill: "#CCCDD2" },
          { d: "M643.650255 240.70055c0 36.715793 29.767586 66.483379 66.483379 66.483379H914.264669L643.650255 36.569515v204.131035z", fill: "#ABAEB8" },
          { d: "M658.278062 431.556851h-292.556124a29.255612 29.255612 0 0 1 0-58.511224h292.556124a29.255612 29.255612 0 0 1 0 58.511224z m0 146.278062h-292.556124a29.255612 29.255612 0 0 1 0-58.511225h292.556124a29.255612 29.255612 0 0 1 0 58.511225z m0 146.278062h-292.556124a29.255612 29.255612 0 0 1 0-58.511225h292.556124a29.255612 29.255612 0 0 1 0 58.511225z", fill: "#91949E" },
        ],
      },
      fileText: {
        viewBox: "-16.5 -14.5 1058 1058",
        parts: [
          { d: "M221.77 49.09c-64.496 0-116.51 52.014-116.51 116.51v698.01c0 64.496 52.014 116.51 116.51 116.51h582.02c63.975 0 115.99-52.014 115.99-116.51V339.84l-0.27-0.27H744.75c-4.031 0-8.016-0.203-11.94-0.6a116.896 116.896 0 0 1-11.59-1.76 115.992 115.992 0 0 1-21.89-6.78 115.838 115.838 0 0 1-10.19-4.89 116.129 116.129 0 0 1-9.6-5.83 116.626 116.626 0 0 1-24.75-22.48 116.456 116.456 0 0 1-6.7-8.96 116.206 116.206 0 0 1-5.82-9.61 115.923 115.923 0 0 1-8.81-20.9 116.698 116.698 0 0 1-4.62-22.76c-0.397-3.924-0.6-7.91-0.6-11.94l0.52-173.97H221.77z m442.15 0l-0.45 149.53c-0.044 18.255 4.672 36.507 13.69 52.39 11.504 20.48 30.028 36.915 51.75 45.86 13.318 5.547 27.781 8.254 42.2 8.08h148.67L663.92 49.09zM308.13 509.9c0.9 0.049 1.964-0.166 2.76 0.05l403.18-0.01c4.388-0.047 8.816-0.146 13.14 0.75 10.273 1.907 19.527 8.327 25.11 17.13 4.27 6.6 6.197 14.53 6.02 22.35 0.302 7.946-1.705 16.004-5.95 22.75-6.647 10.776-18.965 17.694-31.6 17.95-134.025 0.035-268.057 0.03-402.08 0.03-5.054-0.08-10.113 0.188-15.16-0.14-10.508-0.655-20.546-5.992-27.14-14.17-5.893-7.138-8.795-16.486-8.58-25.69-0.296-7.598 1.5-15.3 5.4-21.85 6.717-11.5 19.678-19.09 33.02-19.11l1.88-0.04z m0 222.62c0.9 0.049 1.964-0.176 2.76 0.04l399.81-0.01c5.371 0.09 10.791-0.369 16.1 0.68 10.249 1.788 19.551 8.05 25.22 16.75 4.48 6.68 6.501 14.804 6.32 22.8 0.299 7.921-1.69 15.947-5.91 22.68-6.647 10.82-19.005 17.778-31.68 18.02-133.97 0.035-267.941 0.03-401.91 0.03-5.084-0.079-10.175 0.182-15.25-0.14-10.594-0.645-20.704-6.054-27.31-14.33-5.8-7.123-8.664-16.39-8.45-25.53-0.298-7.617 1.511-15.348 5.43-21.91 6.723-11.462 19.66-19.024 32.97-19.05l1.9-0.03z", fill: "#72A9FE" },
        ],
      },
      filePdf: {
        viewBox: "-15.8 -6.3 1055.7 1055.7",
        parts: [
          { d: "M663.950222 56.888889H260.323556A146.545778 146.545778 0 0 0 113.777778 203.434667v635.505777a146.545778 146.545778 0 0 0 146.545778 146.545778h503.352888A146.545778 146.545778 0 0 0 910.222222 838.940444V303.104c0-32.995556-13.084444-64.625778-36.408889-87.950222L751.900444 93.297778c-23.324444-23.324444-55.011556-36.408889-88.007111-36.408889z", fill: "#FF7878" },
          { d: "M873.813333 215.153778L751.900444 93.297778a124.416 124.416 0 0 0-64.056888-34.133334v136.760889c0 43.463111 35.214222 78.620444 78.620444 78.620445h140.344889a124.472889 124.472889 0 0 0-33.109333-59.392z m-219.591111 350.435555c-23.665778 0-47.104 3.413333-70.712889 7.907556a338.488889 338.488889 0 0 1-69.404444-89.770667c19.114667-62.862222 20.138667-105.528889 5.632-125.724444a36.977778 36.977778 0 0 0-29.127111-14.563556 35.84 35.84 0 0 0-34.702222 17.976889c-20.195556 33.792 9.102222 100.124444 22.584888 126.976-15.530667 48.298667-34.702222 94.378667-59.335111 139.264-106.609778 46.08-108.828444 74.183111-108.828444 84.252445 0 12.344889 6.656 24.689778 19.000889 30.321777a29.752889 29.752889 0 0 0 16.725333 4.437334c28.046222 0 60.586667-31.516444 95.288889-93.297778 43.804444-18.033778 87.438222-32.597333 133.518222-42.666667 23.608889 20.195556 52.679111 31.516444 82.944 33.735111 19.228444 0 56.149333 0 55.751111-38.4 1.194667-14.563556-6.656-39.253333-59.392-40.391111z m-306.631111 147.114667l-3.413333 1.194667c9.955556-14.563556 23.096889-25.941333 39.822222-32.824889a70.542222 70.542222 0 0 1-36.408889 31.630222z m137.443556-334.279111c1.080889-1.137778 3.299556-2.389333 4.551111-2.389333l3.754666 1.194666c5.688889 19.114667 5.688889 39.253333-1.308444 58.083556-8.248889-17.863111-11.605333-37.944889-6.997333-56.888889z m58.254222 217.656889c-24.462222 5.688889-51.370667 13.653333-75.889778 22.641778l-2.503111 0.967111 0.284444-1.991111c12.288-24.860444 23.495111-50.972444 33.564445-77.027556l1.137778-2.56 1.251555 1.536c12.458667 19.171556 28.216889 38.912 45.056 55.808l-2.901333 0.625778z m115.256889 14.108444a92.330667 92.330667 0 0 1-33.564445-8.647111c10.012444-2.218667 18.887111-2.218667 28.899556-2.218667 22.357333 0 26.737778 5.518222 26.965333 8.704-6.656 2.161778-14.449778 3.356444-22.300444 2.161778z", fill: "#F25555" },
          { d: "M653.880889 586.922667c-10.069333 0-18.887111 0-28.956445 2.161777 11.264 5.518222 22.357333 7.68 33.564445 8.647112 7.907556 1.137778 15.701333 0 22.357333-2.161778-0.170667-3.128889-4.608-8.647111-26.965333-8.647111zM501.191111 527.189333l-1.194667-1.479111-1.251555 2.503111c-10.012444 26.112-21.276444 52.167111-33.507556 77.027556l-0.284444 2.048 2.503111-1.024c24.462222-8.988444 51.370667-16.896 75.889778-22.584889l2.844444-0.682667a355.896889 355.896889 0 0 1-44.999111-55.751111z m-7.793778-162.417777l-3.697777-1.194667c-1.308444 0-3.527111 1.194667-4.551112 2.446222-4.664889 18.887111-1.308444 38.968889 6.997334 56.888889 6.940444-18.944 6.940444-39.025778 1.251555-58.140444zM344.177778 701.44l3.413333-1.194667c15.530667-5.688889 27.648-16.782222 36.408889-31.573333-16.725333 6.826667-29.866667 18.204444-39.822222 32.768z m313.628444-69.404444a143.075556 143.075556 0 0 1-82.944-33.792c-46.08 10.069333-89.656889 24.632889-133.518222 42.666666-34.702222 61.838222-67.242667 93.297778-95.288889 93.297778a29.752889 29.752889 0 0 1-16.725333-4.380444 33.109333 33.109333 0 0 1-19.000889-30.321778c0-10.126222 2.218667-38.229333 108.828444-84.309334 24.632889-44.885333 43.804444-90.965333 59.335111-139.264-13.482667-26.908444-42.780444-93.184-22.584888-126.919111a35.84 35.84 0 0 1 34.702222-18.033777c11.377778 0 22.414222 5.688889 29.127111 14.563555 14.506667 20.252444 13.482667 62.862222-5.688889 125.724445a338.488889 338.488889 0 0 0 69.461333 89.770666 382.179556 382.179556 0 0 1 70.656-7.850666c52.736 1.137778 60.586667 25.827556 59.392 40.391111 0.398222 38.4-36.522667 38.4-55.751111 38.4z", fill: "#FFFFFF" },
        ],
      },
      fileWord: {
        viewBox: "2.9 2.9 1018.2 1018.2",
        parts: [
          { d: "M658.78 64.39H269.46c-78.06 0-141.33 63.28-141.33 141.33v612.95c0 78.06 63.28 141.33 141.33 141.33h485.49c78.06 0 141.33-63.28 141.33-141.33V301.88c0-31.83-12.64-62.35-35.15-84.85l-117.5-117.5a120.008 120.008 0 0 0-84.85-35.14z", fill: "#53B7F4" },
          { d: "M647.85 360.65c-13.25 0-24 10.75-24 24v226.26l-94.35-93.29c-9.33-9.22-24.34-9.25-33.69-0.05l-95.26 93.6V383.99c0-13.25-10.75-24-24-24s-24 10.75-24 24V668.4c0 9.67 5.8 18.39 14.72 22.13a24.002 24.002 0 0 0 26.1-5.01L512.58 568.4l118.4 117.07a23.993 23.993 0 0 0 16.88 6.93c3.11 0 6.25-0.61 9.24-1.85a24 24 0 0 0 14.75-22.15V384.65c0-13.25-10.74-24-24-24z m213.28-143.62l-117.5-117.5a120.001 120.001 0 0 0-61.75-32.9v131.88c0 41.87 33.94 75.81 75.81 75.81h135.37a119.975 119.975 0 0 0-31.93-57.29z", fill: "#29A3D3" },
          { d: "M647.86 680.4c-6.2 0-12.3-2.4-16.88-6.93L512.58 556.4 393.37 673.52a23.99 23.99 0 0 1-26.1 5.01 23.992 23.992 0 0 1-14.72-22.13V371.99c0-13.25 10.75-24 24-24s24 10.75 24 24v227.19l95.26-93.6c9.36-9.19 24.37-9.17 33.69 0.05l94.35 93.29V372.65c0-13.25 10.75-24 24-24s24 10.75 24 24V656.4c0 9.68-5.82 18.42-14.75 22.15a24.112 24.112 0 0 1-9.24 1.85z", fill: "#FFFFFF" },
        ],
      },
      fileExcel: {
        viewBox: "-21.5 -21 1067 1067",
        parts: [
          { d: "M174.08 42.666667c-11.52 0-23.808 4.693333-32.256 14.08-8.448 9.386667-13.824 21.12-13.824 32.853333v844.8c0 11.733333 4.608 24.234667 13.824 32.853333 9.216 9.386667 20.736 14.08 32.256 14.08h675.84c11.52 0 23.808-4.693333 32.256-14.08 9.216-9.386667 13.824-21.12 13.824-32.853333V308.608L634.88 42.666667H174.08z", fill: "#3DC188" },
          { d: "M896 308.608h-215.04c-11.52 0-23.808-4.693333-32.256-14.08a45.44 45.44 0 0 1-13.824-32.853333V42.666667L896 308.608z", fill: "#B4EBD3" },
          { d: "M476.672 537.045333L372.224 388.394667h72.192l68.352 106.410666 71.424-106.410666h69.888l-106.752 148.650666 112.128 157.994667h-72.96l-75.264-112.64-75.264 113.408H364.544z", fill: "#FFFFFF" },
        ],
      },
      filePpt: {
        viewBox: "2.9 2.9 1018.2 1018.2",
        parts: [
          { d: "M658.56 63.914667H269.269333A141.312 141.312 0 0 0 127.914667 205.226667v612.992a141.312 141.312 0 0 0 141.354666 141.312h485.461334a141.312 141.312 0 0 0 141.354666-141.354667V301.44c0-31.829333-12.629333-62.293333-35.157333-84.821333l-117.504-117.504a120.021333 120.021333 0 0 0-84.864-35.157334z", fill: "#F98950" },
          { d: "M860.928 216.576l-117.504-117.504a119.978667 119.978667 0 0 0-61.738667-32.896v131.84c0 41.898667 33.92 75.861333 75.818667 75.861333h135.338667a119.893333 119.893333 0 0 0-31.914667-57.301333z m-304.896 131.797333H380.373333a24.021333 24.021333 0 0 0-24.021333 23.978667v302.762667a24.021333 24.021333 0 0 0 48 0v-79.530667h151.68a123.733333 123.733333 0 0 0 123.605333-123.605333 123.733333 123.733333 0 0 0-123.605333-123.605334z m0 199.210667H404.352V396.373333h151.68c41.685333 0 75.605333 33.92 75.605333 75.605334s-33.92 75.605333-75.605333 75.605333z", fill: "#F26C38" },
          { d: "M556.032 336.426667H380.373333a24.021333 24.021333 0 0 0-24.021333 23.978666v302.762667a24.021333 24.021333 0 0 0 48 0v-79.530667h151.68a123.733333 123.733333 0 0 0 123.605333-123.605333 123.733333 123.733333 0 0 0-123.605333-123.605333z m0 199.210666H404.352V384.426667h151.68c41.685333 0 75.605333 33.92 75.605333 75.605333s-33.92 75.605333-75.605333 75.605333z", fill: "#FFFFFF" },
        ],
      },
      fileArchive: {
        viewBox: "-21.5 -21 1067 1067",
        parts: [
          { d: "M640 42.666667l256 256v597.333333c0 46.933333-38.4 85.333333-85.333333 85.333333H213.333333c-46.933333 0-85.333333-38.4-85.333333-85.333333V128c0-46.933333 38.4-85.333333 85.333333-85.333333h426.666667z", fill: "#FFB133" },
          { d: "M640 42.666667v170.666666c0 46.933333 38.4 85.333333 85.333333 85.333334h170.666667l-256-256z", fill: "#FFC878" },
          { d: "M554.666667 597.333333v140.8c0 8.533333-4.266667 17.066667-8.533334 21.333334-4.266667 4.266667-12.8 8.533333-21.333333 8.533333h-64c-8.533333 0-17.066667-4.266667-21.333333-8.533333-4.266667-4.266667-8.533333-12.8-8.533334-21.333334V597.333333H554.666667z m-29.866667 85.333334h-64v64h64V682.666667z m29.866667-196.266667v64h-64v-64H554.666667zM490.666667 42.666667v64H554.666667V170.666667h-64v59.733333H554.666667v64h-64v64H554.666667v64h-64v64H426.666667V418.133333h64V354.133333H426.666667V294.4h64V230.4H426.666667V166.4h64V106.666667H426.666667V42.666667h64z", fill: "#FFFFFF" },
        ],
      },
      fileImage: {
        viewBox: "10.6 13.1 997.7 997.7",
        parts: [
          { d: "M897.463 314.514v538.82a97.524 97.524 0 0 1-97.524 97.523H214.796a97.524 97.524 0 0 1-97.524-97.524V170.667a97.524 97.524 0 0 1 97.524-97.524h441.295z", fill: "#85BCFF" },
          { d: "M660.724 216.99V73.143l241.371 241.371H758.248a97.524 97.524 0 0 1-97.524-97.524z", fill: "#529EE0" },
          { d: "M336.701 372.785h341.333q48.762 0 48.762 48.762V700.22q0 48.762-48.762 48.762H336.701q-48.762 0-48.762-48.762V421.547q0-48.762 48.762-48.762z", fill: "#FFFFFF" },
          { d: "M375.954 460.069a29.013 29.013 0 1 0 58.027 0 29.013 29.013 0 1 0-58.027 0zM487.619 641.463l-73.143-56.32-83.383 85.577v28.526a19.992 19.992 0 0 0 20.724 19.017h312.32a20.236 20.236 0 0 0 20.968-19.017V585.143l-73.143-75.825z", fill: "#85BCFF" },
        ],
      },
      fileAudio: {
        viewBox: "-15.8 -6.3 1055.7 1055.7",
        parts: [
          { d: "M663.950222 56.888889H260.323556A146.545778 146.545778 0 0 0 113.777778 203.434667v635.505777a146.545778 146.545778 0 0 0 146.545778 146.545778h503.352888A146.545778 146.545778 0 0 0 910.222222 838.940444V303.217778c0-32.995556-13.084444-64.682667-36.408889-88.007111l-121.856-121.799111C728.632889 69.973333 696.888889 56.888889 663.893333 56.888889z", fill: "#FF9640" },
          { d: "M873.813333 215.153778l-121.856-121.799111a124.416 124.416 0 0 0-64.056889-34.133334v136.760889c0 43.406222 35.214222 78.563556 78.620445 78.563556h140.344889a124.359111 124.359111 0 0 0-33.109334-59.392z", fill: "#F9C499" },
          { d: "M718.563556 489.130667a56.263111 56.263111 0 0 1-8.419556 20.252444c-3.356444 5.12-6.712889 8.533333-10.126222 6.826667-3.356444 0-5.12-22.016-6.712889-25.429334a65.592889 65.592889 0 0 1-5.063111-18.545777c-1.706667-13.539556-6.712889-25.429333-15.189334-30.435556-8.419556-6.826667-20.195556-11.889778-35.384888-15.303111a111.104 111.104 0 0 1-45.568-20.195556c-13.482667-10.183111-28.672-18.602667-37.091556-28.785777-8.476444-8.419556-15.189333-10.183111-18.545778-8.419556-5.063111 1.706667-6.712889 6.769778-6.712889 11.832889v314.424889c0 8.533333-1.706667 18.602667-5.12 28.785778-3.299556 10.183111-5.063111 20.252444-13.482666 30.378666-8.419556 10.24-20.195556 16.952889-35.384889 23.722667s-33.735111 10.183111-54.044445 11.832889a122.311111 122.311111 0 0 1-60.643555-11.832889 121.059556 121.059556 0 0 1-42.154667-32.142222 69.461333 69.461333 0 0 1-15.246222-43.975111c0-15.189333 6.826667-30.378667 21.959111-43.918223a109.795556 109.795556 0 0 1 45.511111-28.785777c16.896-5.12 32.085333-8.419556 47.217778-8.419556 15.246222 0 38.855111 0 50.631111 3.413333 11.776 3.356444 20.252444 5.063111 27.022222 6.712889v-299.235555c0-10.24 3.356444-18.602667 8.419556-25.315556 5.063111-6.826667 13.482667-10.24 21.902222-11.889778 8.476444-1.706667 15.189333 0 20.252444 5.12 5.12 3.356444 0 10.126222 6.712889 16.839112 5.12 6.826667 11.832889 15.303111 20.309334 25.372444 8.419556 10.24 18.488889 18.602667 31.971555 27.079111 11.832889 8.419556 21.959111 13.482667 30.378667 18.602667 8.419556 3.356444 16.896 6.769778 23.665778 10.183111 6.712889 3.356444 15.132444 6.712889 21.902222 11.776 6.712889 5.12 15.189333 11.832889 23.552 22.016 8.476444 10.183111 13.482667 18.545778 15.246222 28.728889 0 10.183111 0 20.252444-1.706667 28.728889z", fill: "#FFFFFF" },
        ],
      },
      fileVideo: {
        viewBox: "3.9 2.9 1018.2 1018.2",
        parts: [
          { d: "M928 310.3v550.3c0 55-44.6 99.6-99.6 99.6H197.6c-55 0-99.6-44.6-99.6-99.6V163.4c0-55 44.6-99.6 99.6-99.6h483.9L928 310.3z", fill: "#C386F0" },
          { d: "M592.1 412.4H330.6c-24.9 0-37.3 12.4-37.3 37.3v205.4c0 24.9 12.4 37.3 37.3 37.3H592c24.9 0 37.3-12.4 37.3-37.3V449.8c0.1-24.9-12.3-37.4-37.2-37.4zM728.9 474.8c-7.8-13.4-24.9-17.9-38.3-10.2l-47.3 27.2V621l47.3 27.3c18.7 10.8 42-2.7 42-24.3V488.8c0.1-4.9-1.2-9.8-3.7-14z", fill: "#FFFFFF" },
          { d: "M681.5 210.7V63.8L928 310.3H781.1c-55 0-99.6-44.5-99.6-99.6", fill: "#A15FDE" },
        ],
      },
      file: ["M6 3.5h7l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1z", "M13 3.5v5h5"],
      // 上箭头 / 主目录 / 刷新：三个图标共用 5.4–18.6 的纵向范围与 12.8–13.2 的宽度，
      // 放在一起时上下沿与重心对齐，不再一大一小。
      up: ["M12 18.6V5.4", "M5.6 11.8 12 5.4l6.4 6.4"],
      home: ["M5.6 10.9 12 5.4l6.4 5.5V18.6H5.6z"],
      refresh: ["M18.6 12a6.6 6.6 0 1 1-1.9-4.7", "M18.6 5.4v4h-4"],
      search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M16.2 16.2L21 21"],
      chevron: ["M9 5l7 7-7 7"],
      upload: ["M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5", "M5 15.5v2A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-2"],
      download: ["M12 4v12m0 0l4.5-4.5M12 16l-4.5-4.5", "M5 15.5v2A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-2"],
      archive: ["M4 4h16v5H4z", "M5.5 9v9.5A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5V9", "M10.5 13h3"],
      copy: ["M9 9h9.5A1.5 1.5 0 0 1 20 10.5V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z", "M5 15H4.5A.5.5 0 0 1 4 14.5V4a1 1 0 0 1 1-1h9.5a.5.5 0 0 1 .5.5V5"],
      reveal: ["M4 7.5A1.5 1.5 0 0 1 5.5 6h4l1.8 2.2h7.2A1.5 1.5 0 0 1 20 9.7v7.8A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z", "M14 4l3 3-3 3", "M9 7h8"],
      eye: ["M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
      hidden: ["M4 4l16 16", "M9.9 5.1A9.9 9.9 0 0 1 12 4.9c6 0 10.5 7.1 10.5 7.1a17 17 0 0 1-3.4 4.1", "M6.6 6.6A17.4 17.4 0 0 0 1.5 12S6 19.1 12 19.1a10 10 0 0 0 3.5-.6"],
      pencil: ["M4.5 19.5l.9-3.7L16.1 5.1a1.6 1.6 0 0 1 2.3 0l.5.5a1.6 1.6 0 0 1 0 2.3L8.2 18.6l-3.7.9z", "M14.6 6.6l2.8 2.8"],
      scissors: ["M7 4.5l9.5 11.5", "M17 4.5L7.5 16", "M9.4 15.6a2.4 2.4 0 1 1-3.4 3.4 2.4 2.4 0 0 1 3.4-3.4z", "M14.6 15.6a2.4 2.4 0 1 0 3.4 3.4 2.4 2.4 0 0 0-3.4-3.4z"],
      trash: ["M4 7h16", "M9.5 7V5.4A1.4 1.4 0 0 1 10.9 4h2.2a1.4 1.4 0 0 1 1.4 1.4V7", "M6.5 7l.9 12.1a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7", "M10.5 11v6", "M13.5 11v6"],
      folderPlus: ["M3 7.5A1.5 1.5 0 0 1 4.5 6h4l1.8 2.2h8.2A1.5 1.5 0 0 1 20 9.7v7.8A1.5 1.5 0 0 1 18.5 19h-14A1.5 1.5 0 0 1 3 17.5z", "M12 11.5v5", "M9.5 14h5"],
      filePlus: ["M6 3.5h7l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1z", "M13 3.5v5h5", "M12 13v5", "M9.5 15.5h5"],
      paste: ["M9 5.5h6", "M8 5.5H6.5A1.5 1.5 0 0 0 5 7v12.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7a1.5 1.5 0 0 0-1.5-1.5H16"],
      link: ["M10.2 13.8a4 4 0 0 1 0-5.6l1.9-1.9a4 4 0 1 1 5.6 5.6l-1.1 1.1", "M13.8 10.2a4 4 0 0 1 0 5.6l-1.9 1.9a4 4 0 1 1-5.6-5.6l1.1-1.1"],
      text: ["M5 6h14", "M12 6v12", "M9 18h6"],
      // Terminal settings: palette, line spacing, tabs and caret.
      // "A" with a colour swatch: text colours.
      palette: ["M4.5 18 9 5.5h2.5L16 18", "M6.8 13.2h8.4", "M18 14.2h2.6v2.6H18z"],
      lineHeight: ["M4 6.5h8", "M4 12h8", "M4 17.5h8", "M18 5.5v13", "M15.9 7.6 18 5.5l2.1 2.1", "M15.9 16.4 18 18.5l2.1-2.1"],
      tabs: ["M3.5 11h17v7.5h-17z", "M5.4 11V6.4h5V11", "M11.4 11V6.4h5V11"],
      cursor: ["M7.5 5h9", "M12 5v14", "M7.5 19h9"],
      history: ["M4.9 8.3a7.6 7.6 0 1 1 1.3 7.2", "M4.6 4.5v3.9h3.9", "M12 8.2v4.1l2.7 1.6"],
      // A page of text: search file contents.
      docText: [
        "M3.8 5.2h11.4l5 4.6v9H3.8z",
        "M15.2 5.2v4.6h5",
        "M7.4 12h9.2",
        "M7.4 15h6.8",
      ],
      clear: ["M4 6.5h16", "M4 12h9.5", "M4 17.5h7", "M16.4 13.4l5 5", "M21.4 13.4l-5 5"],
      external: ["M14 4h6v6", "M20 4l-8 8", "M18.5 14v5.5A1.5 1.5 0 0 1 17 21H5.5A1.5 1.5 0 0 1 4 19.5V8a1.5 1.5 0 0 1 1.5-1.5H11"],
      squares: ["M4 5.5A1.5 1.5 0 0 1 5.5 4h6A1.5 1.5 0 0 1 13 5.5v6A1.5 1.5 0 0 1 11.5 13h-6A1.5 1.5 0 0 1 4 11.5z", "M11 15.5A1.5 1.5 0 0 1 12.5 14h6a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5z"],
      // A folder with a folder inside it: search this folder and its children.
      folderNested: [
        "M3.4 8.4a1.6 1.6 0 0 1 1.6-1.6h3.1l1.5 1.8h7.4a1.6 1.6 0 0 1 1.6 1.6v7a1.6 1.6 0 0 1-1.6 1.6H5a1.6 1.6 0 0 1-1.6-1.6z",
        "M11.2 12.4h1.9l1.1 1.3h2.9a1.2 1.2 0 0 1 1.2 1.2v2.8a1.2 1.2 0 0 1-1.2 1.2h-5.9a1.2 1.2 0 0 1-1.2-1.2v-4.1a1.2 1.2 0 0 1 1.2-1.2z",
      ],
      viewList: ["M3.6 7.2h3.4", "M9.4 7.2h11", "M3.6 12h3.4", "M9.4 12h11", "M3.6 16.8h3.4", "M9.4 16.8h7.4"],
      // Two stacked sections, each with its own header row: the grouped view.
      viewGrouped: ["M5.4 5h13.2a1.6 1.6 0 0 1 1.6 1.6v10.8a1.6 1.6 0 0 1-1.6 1.6H5.4a1.6 1.6 0 0 1-1.6-1.6V6.6A1.6 1.6 0 0 1 5.4 5z", "M3.8 9.6h16.4", "M3.8 14.2h16.4"],
      // The tick and the cross of its neighbours side by side: invert the selection.
      // Label icons for the details list.
      // All drawn inside the same 16x16 optical box (4..20), so the sizes match at 13px.
      infoName: ["M5.2 4h9.4l4.2 4.2v11.8H5.2z", "M14.6 4v4.2h4.2"],
      infoSize: ["M12 3.8 19.8 8v8L12 20.2 4.2 16V8z", "M4.2 8 12 12.2 19.8 8", "M12 12.2v8"],
      infoPlace: ["M12 20.2s6.6-6.4 6.6-10.4A6.6 6.6 0 0 0 5.4 9.8c0 4 6.6 10.4 6.6 10.4z", "M12 12.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4"],
      infoBorn: ["M6.2 5.8h11.6a1.8 1.8 0 0 1 1.8 1.8v10.6a1.8 1.8 0 0 1-1.8 1.8H6.2a1.8 1.8 0 0 1-1.8-1.8V7.6a1.8 1.8 0 0 1 1.8-1.8z", "M4.4 10.2h15.2", "M8.2 3.8v3.6", "M15.8 3.8v3.6"],
      infoTime: ["M12 19.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z", "M12 8.2V12l2.9 1.8"],
      infoAcl: ["M5.2 10.6h13.6v9.2H5.2z", "M8.4 10.6V8.2a3.6 3.6 0 0 1 7.2 0v2.4"],
      // A prompt chevron beside a cursor: the terminal.
      terminal: ["M4.6 6.4l5.2 5.6-5.2 5.6", "M12.4 17.6h7"],
      viewInvert: ["M6.4 9.4h10.2l-2.9-2.9", "M17.6 14.6H7.4l2.9 2.9"],
      viewGrid: ["M4 4.5h6v6H4z", "M14 4.5h6v6h-6z", "M4 13.5h6v6H4z", "M14 13.5h6v6h-6z"],
      info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 11v5.5", "M12 7.6h.01"],
      chevronDown: ["M6 9.5l6 6 6-6"],
      maximize: ["M4.5 9.5v-5h5", "M19.5 9.5v-5h-5", "M4.5 14.5v5h5", "M19.5 14.5v5h-5"],
      minimize: ["M9.5 4.5v5h-5", "M14.5 4.5v5h5", "M9.5 19.5v-5h-5", "M14.5 19.5v-5h5"],
      plus: ["M12 5v14", "M5 12h14"],
      check: ["M5 12.5l4.5 4.5L19 7"],
      undo: ["M4 9h9.5a5 5 0 0 1 0 10H8", "M7.5 5.5L4 9l3.5 3.5"],
      sortIcon: ["M4 7h9", "M4 12h6", "M4 17h3", "M18 5.5v13", "M15 15.5l3 3 3-3"],
      moreIcon: ["M6 12h.01", "M12 12h.01", "M18 12h.01"],
      pane: ["M3.5 5.5h17v13h-17z", "M15 5.5v13"],
      close: ["M7 7l10 10", "M17 7L7 17"],
      user: ["M12 12.2a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4", "M4.8 19.6c.7-3.3 3.7-5.2 7.2-5.2s6.5 1.9 7.2 5.2"],
      tag: ["M4.2 12.6V5.7A1.5 1.5 0 0 1 5.7 4.2h6.9l7.2 7.2a1.5 1.5 0 0 1 0 2.1l-6.3 6.3a1.5 1.5 0 0 1-2.1 0z", "M8.1 8.1h.01"],
      shield: ["M12 3.6 4.8 6.2v5.9c0 4.2 3 7.3 7.2 8.4 4.2-1.1 7.2-4.2 7.2-8.4V6.2z", "M8.9 12.2l2.1 2.1 4.1-4.2"],
      clip: ["M15.6 8.4l-6.1 6.1a2.1 2.1 0 1 0 3 3l6.1-6.1a4.2 4.2 0 0 0-6-6l-6.1 6.1a6.3 6.3 0 0 0 9 9l5.1-5.1"],
      at: ["M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0z", "M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"],
      briefcase: [
        "M4 9.2A1.6 1.6 0 0 1 5.6 7.6h12.8A1.6 1.6 0 0 1 20 9.2V17a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 17z",
        "M9 7.6V6.1a1.2 1.2 0 0 1 1.2-1.2h3.6A1.2 1.2 0 0 1 15 6.1v1.5",
      ],
      sliders: [
        "M4 7h4.6", "M13.4 7H20", "M11 5.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8",
        "M4 12h8.6", "M17.4 12H20", "M15 10.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8",
        "M4 17h2.6", "M11.4 17H20", "M9 15.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8",
      ],
    };

    /**
     * Render a named icon.
     * @param {string} name - shape name
     * @param {number} size - square edge
     * @returns {object} svg element
     */
    /** Uniform 16px line icons for the settings nav (same stroke + padding). */
    var NAV_GLYPHS = {
      /* Soft 1.35px line set; every shape is drawn inside x/y 3-13 for even weight. */
      startup: [{ d: "M8 3.2v4.6" }, { d: "M3.9 9.1a4.6 4.6 0 1 0 8.2 0" }],
      lang: [{ d: "M3.4 8a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0" }, { d: "M3.4 8h9.2" }, { d: "M8 3.4c-2 1.7-2 7.5 0 9.2" }],
      theme: [{ d: "M3.4 8a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0" }, { d: "M8 3.4a4.6 4.6 0 0 1 0 9.2z", fill: "currentColor", noStroke: true }],
      order: [{ d: "M3.2 4.4h9.6" }, { d: "M3.2 8h6.2" }, { d: "M3.2 11.6h3.4" }],
      side: [{ d: "M3.2 3.6h9.6v8.8H3.2z", rx: 1 }, { d: "M3.2 4.6a1 1 0 0 1 1-1h2.4v8.8H4.2a1 1 0 0 1-1-1z", fill: "currentColor", noStroke: true }],
      search: [{ d: "M7.1 3.1a4 4 0 1 0 0 8 4 4 0 0 0 0-8" }, { d: "M10.2 10.2 12.9 12.9" }],
      pane: [{ d: "M3.2 3.6h9.6v8.8H3.2z", rx: 1 }, { d: "M9.9 3.6v8.8" }, { d: "M5.6 6.6 7 8l-1.4 1.4" }],
      term: [{ d: "M3.6 4.9 7 8l-3.4 3.1" }, { d: "M8.6 11.1h3.4" }],
      keys: [{ d: "M2.8 4.6h10.4v6.8H2.8z", rx: 1.2 }, { d: "M5 7h.01M7.2 7h.01M9.4 7h.01M6.6 9.4h2.8" }],
      scFiles: [{ d: "M4.6 3.4h5.2l1.6 1.6h2.4v6.4H4.6z" }, { d: "M3 6.4v6.2h7.4" }],
      scNav: [{ d: "M8 2.9a5.1 5.1 0 1 0 0 10.2 5.1 5.1 0 0 0 0-10.2" }, { d: "M10.1 5.9 8.9 9 5.8 10.1 7 7z" }],
      scViews: [{ d: "M3.4 3.4h4v4h-4zM8.6 3.4h4v4h-4zM3.4 8.6h4v4h-4zM8.6 8.6h4v4h-4z" }],
      scEdit: [{ d: "M10.9 3.1 12.9 5.1 6.3 11.7H4.3V9.7z" }, { d: "M9.6 4.4l2 2" }],
      updates: [{ d: "M12.6 5.4A4.9 4.9 0 1 0 12.8 8" }, { d: "M12.7 3.2v2.4h-2.4" }],
      about: [{ d: "M3.4 8a4.6 4.6 0 1 0 9.2 0 4.6 4.6 0 1 0-9.2 0" }, { d: "M8 7.5v3.1" }, { d: "M8 5.4v.02" }],
    };

    /**
     * Render a nav icon at a uniform visual weight.
     * @param {string} id - nav item id
     * @param {number} [size] - pixel size
     * @returns {object} svg element
     */
    function navGlyph(id, size) {
      var paths = NAV_GLYPHS[id] || [];
      var px = size || 15;
      return h("svg", {
        width: px, height: px, viewBox: "0 0 16 16", fill: "none",
        stroke: "currentColor", "stroke-width": "1.35",
        "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true",
      }, paths.map(function (path, index) {
        return h("path", { key: "p" + index, d: path.d, fill: path.fill || "none", stroke: path.noStroke ? "none" : "currentColor" });
      }));
    }

    function glyph(name, size) {
      return icon(SHAPES[name] || SHAPES.file, size);
    }

    /**
     * The icon shape an entry should use.
     * @param {object} entry - listing row
     * @returns {string} shape name
     */
    function entryShape(entry) {
      if (!entry) return "file";
      if (entry.dir) return "folderFilled";
      var byKind = {
        text: "fileText",
        image: "fileImage",
        pdf: "filePdf",
        word: "fileWord",
        excel: "fileExcel",
        ppt: "filePpt",
        archive: "fileArchive",
        audio: "fileAudio",
        video: "fileVideo",
      };
      return byKind[entry.kind] || "fileOther";
    }

    /**
     * Human label for an entry's kind, shown in the list view.
     * @param {object} entry - listing row
     * @returns {string} label
     */
    function kindLabel(entry) {
      if (!entry) return "";
      if (entry.dir) return t("文件夹");
      var byKind = {
        text: t("文本文件"),
        image: t("图片"),
        pdf: t("PDF 文档"),
        word: t("Word 文档"),
        excel: t("Excel 表格"),
        ppt: t("PPT 演示"),
        archive: t("压缩包"),
        audio: t("音频"),
        video: t("视频"),
        binary: t("二进制文件"),
      };
      return byKind[entry.kind] || t("文件");
    }

    /**
     * Accent colour used by a grouped-view section.
     * @param {string} kind - entry kind
     * @param {boolean} dir - whether the section holds folders
     * @returns {string} hex colour
     */
    function kindColor(kind, dir) {
      if (dir) return "#3b82f6";
      var byKind = {
        text: "#64748b", image: "#a855f7", pdf: "#ef4444", word: "#2563eb",
        excel: "#16a34a", ppt: "#f97316", archive: "#d97706", audio: "#db2777",
        video: "#7c3aed", binary: "#6b7280",
      };
      return byKind[kind] || "#6b7280";
    }

    /**
     * Human-readable byte size.
     * @param {number} bytes - raw size
     * @returns {string} formatted size
     */
    /** Lines in a text payload; a trailing newline does not add an empty line. */
    function lineCountOf(text) {
      if (typeof text !== "string" || text === "") return 0;
      var count = text.split("\n").length;
      if (text.charAt(text.length - 1) === "\n") count -= 1;
      return count > 0 ? count : 1;
    }

    /** Small LRU for text preview payloads: reopening a file should not refetch. */
    var PREVIEW_TEXT_CACHE = new Map();
    var DETAILS_CACHE = new Map();
    function previewCacheKey(entry) {
      return entry.path + ":" + String(entry.mtime || 0) + ":" + String(entry.size || 0);
    }
    function rememberPreview(key, body) {
      if (!key || !body) return;
      if (PREVIEW_TEXT_CACHE.size >= 30) {
        var oldest = PREVIEW_TEXT_CACHE.keys().next();
        if (!oldest.done) PREVIEW_TEXT_CACHE.delete(oldest.value);
      }
      PREVIEW_TEXT_CACHE.set(key, body);
    }

    function unitFactor(unit) {
      if (unit === "GB") return 1024 * 1024 * 1024;
      if (unit === "MB") return 1024 * 1024;
      if (unit === "KB") return 1024;
      return 1;
    }

    function pendingText(entry, text) {
      return entry && entry.meta === false ? "…" : text;
    }

    /** Highlight every query occurrence in a row label. */
    function highlightText(text, needle) {
      var value = String(text || "");
      var term = String(needle || "").trim();
      if (!term) return value;
      var lower = value.toLowerCase();
      var target = term.toLowerCase();
      var parts = [];
      var from = 0;
      var at = lower.indexOf(target, from);
      var guard = 0;
      while (at !== -1 && guard < 12) {
        if (at > from) parts.push(value.slice(from, at));
        parts.push(h("mark", { className: "dfx-hit", key: "m" + parts.length }, value.slice(at, at + term.length)));
        from = at + term.length;
        at = lower.indexOf(target, from);
        guard += 1;
      }
      if (from === 0) return value;
      if (from < value.length) parts.push(value.slice(from));
      return parts;
    }

    /** One memoised file row: scroll updates reuse rows that did not change. */
    var FileRow = React.memo(function (props) {
      var entry = props.entry;
      var actions = props.actions.current;
      var fileSub = null;
      if (props.fileFirst) {
        var metaParts = [kindLabel(entry)];
        if (!entry.dir) {
          var fileSizeText = pendingText(entry, formatSize(entry.size));
          if (fileSizeText) metaParts.push(fileSizeText);
        }
        if (entry.hit) {
          var hitDir = entry.hit.parent || parentOf(entry.path);
          if (hitDir) {
            var relDir = hitDir.replace(/\\/g, "/").split("/").filter(Boolean).slice(-2).join(" / ");
            if (relDir) metaParts.push(relDir);
          }
        }
        var metaNode = entry.hit && entry.snippet
          ? hitSnippet(entry, "dfx-name-subsnip")
          : h("span", { className: "dfx-name-submeta" }, metaParts.join(" · "));
        fileSub = h("span", { className: "dfx-name-sub" }, metaNode);
      }
      return h("div", {
        "data-entry-path": entry.path,
        "data-entry-dir": entry.dir ? "1" : "",
        className: "dfx-row" + (props.grouped ? " dfx-row--grouped" : "") + (props.fileFirst ? " dfx-row--file-first" : "") + (entry.hit ? " dfx-row--hit" : "") + (props.selected ? " dfx-row--sel" : "") + (props.drop ? " dfx-drop-target" : ""),
        title: props.title,
        draggable: true,
        onDragStart: function (event) { actions.startDrag(event, entry); },
        onClick: function (event) { if (entry.hit) { actions.selectSearchHit(entry); return; } actions.applyClick(entry, event); },
        onDoubleClick: function (event) { if (entry.hit) { actions.openSearchHit(entry.hit); return; } actions.openEntry(entry, event); },
        onContextMenu: function (event) { actions.openRowMenu(event, entry); },
      },
        h("div", { className: "dfx-name" },
          h("span", { className: "dfx-name-icon" + (entry.dir ? " dfx-name-icon--folder" : "") }, glyph(entryShape(entry), 16)),
          h("span", { className: "dfx-name-text" + (entry.hidden ? " dfx-name-text--dim" : ""), title: entry.name },
            entry.hit ? highlightText(entry.name, props.query) : highlightText(props.displayName, props.query),
            props.gitLetter ? h("span", {
              className: "dfx-git dfx-git--" + props.gitLetter,
              title: props.gitTitle,
              "aria-label": props.gitTitle,
            }, props.gitLabel) : null),
          props.fileFirst ? fileSub : null),
        props.grouped ? null : h("div", { className: "dfx-cell" }, kindLabel(entry)),
        h("div", { className: "dfx-cell" }, entry.dir ? "" : pendingText(entry, formatSize(entry.size))),
        h("div", { className: "dfx-cell" }, pendingText(entry, formatDate(entry.mtime))),
        props.grouped ? null : h("div", { className: "dfx-cell" }, pendingText(entry, formatDate(entry.birthtime))),
        props.grouped ? null : h("div", { className: "dfx-cell" }, pendingText(entry, formatDate(entry.atime))),
        props.snippet);
    }, function (prev, next) {
      return prev.entry === next.entry
        && prev.grouped === next.grouped
        && prev.fileFirst === next.fileFirst
        && prev.selected === next.selected
        && prev.drop === next.drop
        && prev.query === next.query
        && prev.title === next.title
        && prev.displayName === next.displayName
        && prev.gitLetter === next.gitLetter
        && prev.gitLabel === next.gitLabel
        && prev.gitTitle === next.gitTitle
        && prev.snippet === next.snippet;
    });

    function formatSize(bytes) {
      if (typeof bytes !== "number" || !isFinite(bytes) || bytes < 0) return "";
      if (bytes === 0) return "0 B";
      if (bytes < 1024) return bytes + " B";
      var units = ["KB", "MB", "GB", "TB"];
      var value = bytes / 1024;
      var unit = 0;
      while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
      return (value >= 10 ? Math.round(value) : Math.round(value * 10) / 10) + " " + units[unit];
    }

    /**
     * Compact local timestamp.
     * @param {number} ms - epoch milliseconds
     * @returns {string} formatted date
     */
    /** Version history dates are always shown as YYYY-MM-DD. */
    function versionDateLabel(value) {
      var text = String(value || "");
      if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
      var now = new Date();
      var today = now.getFullYear() + "-" + ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
      if (text === "今天" || text === "Today" || text === "") return today;
      var m = /^(\d{2})-(\d{2})$/.exec(text);
      if (m) return now.getFullYear() + "-" + m[1] + "-" + m[2];
      return text;
    }

    function formatDate(ms) {
      if (!ms) return "";
      var date = new Date(ms);
      if (isNaN(date.getTime())) return "";
      var pad = function (value) { return String(value).padStart(2, "0"); };
      return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
    }

    /**
     * Compare two entry names in the user's locale.
     * @param {string} a - left name
     * @param {string} b - right name
     * @returns {number} sort order
     */
    function compareNames(a, b) {
      try {
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
      } catch (error) {
        return a < b ? -1 : a > b ? 1 : 0;
      }
    }

    /**
     * Parent directory of a POSIX or Windows path.
     * @param {string} target - absolute path
     * @returns {string} parent path
     */
    /**
     * Last path segment, for labels.
     * @param {string} target - absolute path
     * @returns {string} the segment
     */
    function basenameOf(target) {
      var parts = String(target || "").split(/[\\/]/).filter(Boolean);
      return parts.length ? parts[parts.length - 1] : String(target || "");
    }

    function parentOf(target) {
      if (!target) return "";
      var cut = Math.max(target.lastIndexOf("/"), target.lastIndexOf("\\"));
      return cut > 0 ? target.slice(0, cut) : target;
    }

    /**
     * Split an absolute path into breadcrumb segments from the root.
     * @param {object} listing - current listing
     * @returns {Array} crumbs
     */
    function crumbsOf(listing) {
      if (!listing) return [];
      var rootPath = listing.root || "";
      var current = listing.path || "";
      if (!rootPath || current.indexOf(rootPath) !== 0) {
        return [{ label: current.split(/[\\/]/).pop() || current, path: current }];
      }
      var suffix = current.slice(rootPath.length).split(/[\\/]/).filter(Boolean);
      var rootLabel = rootPath.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || rootPath;
      var out = [{ label: rootLabel, path: rootPath }];
      var walked = rootPath;
      suffix.forEach(function (part) {
        walked = walked + (/[\\/]$/.test(walked) ? "" : "/") + part;
        out.push({ label: part, path: walked });
      });
      return out;
    }

    /** Renderers the preview pane knows, keyed by lower-case extension. */
    var PREVIEW_BY_EXT = {
      png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image",
      bmp: "image", ico: "image", svg: "image",
      pdf: "pdf",
      md: "markdown", markdown: "markdown",
      // html / htm are deliberately not rendered: they open as source text.
      csv: "csv", tsv: "csv",
      json: "json",
      xlsx: "sheet", xlsm: "sheet", xls: "sheet",
      docx: "doc", docm: "doc", doc: "doc",
      mp3: "audio", wav: "audio", m4a: "audio", aac: "audio", flac: "audio",
      ogg: "audio", oga: "audio", opus: "audio", aiff: "audio", aif: "audio",
      mp4: "video", m4v: "video", mov: "video", webm: "video", ogv: "video",
    };

    /** Preview kinds that need the file's text before they can render. */
    var TEXT_PREVIEW_KINDS = { text: 1, markdown: 1, csv: 1, json: 1 };

    /** Preview kinds loaded by a browser media element straight from /raw. */
    var RAW_PREVIEW_KINDS = { image: 1, pdf: 1, audio: 1, video: 1 };

    /**
     * Build an Error from a failed preview response while keeping the host's
     * machine-readable code (e.g. outside-access-scope) for the access guide.
     * @param {object} result - apiGet result
     * @param {string} fallback - message when the host sent none
     * @returns {Error} failure with the host code attached
     */
    function previewError(result, fallback) {
      var body = result && result.body;
      var failure = new Error(t((body && body.message) || fallback));
      failure.code = body && body.code ? body.code : null;
      return failure;
    }

    /** Archive formats never have a preview renderer; do not route them through the text reader. */
    var ARCHIVE_PREVIEW_EXT = /^(?:zip|rar|7z|tar|gz|tgz|bz2|tbz|xz|txz|zst|lz|lzma|dmg|iso|cab|jar|war)$/;

    /**
     * Pick a renderer for one entry, mirroring what DSH's own document preview
     * supports (images, PDF, markdown, HTML, CSV/TSV) and falling back to text.
     * @param {object} entry - file entry
     * @returns {string|null} preview kind, or null for folders
     */
    function previewKindOf(entry) {
      if (!entry || entry.dir) return null;
      var name = String(entry.name || "");
      var dot = name.lastIndexOf(".");
      var ext = dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
      if (entry.kind === "archive" || ARCHIVE_PREVIEW_EXT.test(ext)) return "unsupported";
      return PREVIEW_BY_EXT[ext] || "text";
    }

    /**
     * Pick direct child photos for a folder cover/gallery. SVG/ICO are usable
     * image previews themselves, but as a 16:9 cover an app icon would be
     * stretched into a giant illustration; leave those to the placeholder.
     * @param {Array<object>} list - directory entries
     * @returns {Array<object>} up to 9 gallery photos
     */
    function folderGalleryImages(list) {
      return (Array.isArray(list) ? list : []).filter(function (entry) {
        return entry && !entry.dir && previewKindOf(entry) === "image" && !/\.(?:svg|ico)$/i.test(String(entry.name || ""));
      }).slice(0, 9);
    }

    /**
     * Split one line into markdown inline nodes (bold, italic, code, links).
     * @param {string} line - source line
     * @param {object} h - element factory
     * @returns {Array} nodes
     */
    function markdownInline(line, h, baseDir) {
      var nodes = [];
      var pattern = /(!\[[^\]]*\]\([^)]+\)|\*\*[^*]+\*\*|\x60[^\x60]+\x60|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
      var last = 0;
      var match = pattern.exec(line);
      var key = 0;
      while (match) {
        if (match.index > last) nodes.push(line.slice(last, match.index));
        var token = match[0];
        if (token.charAt(0) === "!") {
          var image = token.slice(2, -1).split("](");
          nodes.push(h("img", { key: "md" + key, className: "dfx-md-img", src: mdAssetUrl(image[1], baseDir), alt: image[0], loading: "lazy" }));
        } else if (token.slice(0, 2) === "**") {
          nodes.push(h("strong", { key: "md" + key }, token.slice(2, -2)));
        } else if (token.charCodeAt(0) === 96) {
          // Rich editors sometimes leave **markers** inside a code span; keep the text only.
          var codeText = token.slice(1, -1).replace(/^\*\*([\s\S]*)\*\*$/, "$1");
          nodes.push(h("code", { key: "md" + key, className: "dfx-md-code" }, codeText));
        } else if (token.charAt(0) === "[") {
          var split = token.slice(1, -1).split("](");
          nodes.push(h("a", { key: "md" + key, href: split[1], target: "_blank", rel: "noreferrer noopener" }, split[0]));
        } else {
          nodes.push(h("em", { key: "md" + key }, token.slice(1, -1)));
        }
        key += 1;
        last = match.index + token.length;
        match = pattern.exec(line);
      }
      if (last < line.length) nodes.push(line.slice(last));
      return nodes;
    }

    /**
     * Render markdown into a small element tree (headings, lists, quotes, code).
     * @param {string} text - markdown source
     * @param {object} h - element factory
     * @returns {Array} nodes
     */
    /** Split one markdown table row into trimmed cells. */
    function markdownTableRow(line) {
      return String(line).trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (cell) {
        return cell.trim();
      });
    }

    /** Column alignments from the "|---|:--:|---:|" separator, or null. */
    function markdownTableAlign(line) {
      if (String(line).indexOf("|") < 0) return null;
      var cells = markdownTableRow(line);
      if (cells.length === 0) return null;
      var align = [];
      for (var i = 0; i < cells.length; i += 1) {
        var cell = cells[i].replace(/\s/g, "");
        if (!/^:?-{2,}:?$/.test(cell)) return null;
        var left = cell.charAt(0) === ":";
        var right = cell.charAt(cell.length - 1) === ":";
        align.push(left && right ? "center" : right ? "right" : "left");
      }
      return align;
    }


    /** Resolve a relative image path against the file being previewed. */
    function mdAssetUrl(src, baseDir) {
      var value = String(src || "");
      if (!value || /^(https?:|data:|mailto:|#|\/)/i.test(value) || !baseDir) return value;
      var parts = String(baseDir).split("/").filter(Boolean);
      value.replace(/^\.\//, "").split("/").forEach(function (segment) {
        if (segment === ".." || segment === "." || segment === "") {
          if (segment === "..") parts.pop();
        } else {
          parts.push(segment);
        }
      });
      return API + "/raw?path=" + encodeURIComponent("/" + parts.join("/"));
    }

    /** Block-level HTML tags we are willing to render inside the preview. */
    var MD_HTML_BLOCKS = { div: 1, p: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, table: 1, ul: 1, ol: 1, center: 1, section: 1, details: 1, blockquote: 1, figure: 1, img: 1 };
    var MD_HTML_VOID = { img: 1, br: 1, hr: 1, input: 1, source: 1, meta: 1, link: 1, wbr: 1 };
    var MD_HTML_ALLOWED = { DIV: 1, P: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, IMG: 1, A: 1, B: 1, STRONG: 1, I: 1, EM: 1, BR: 1, SUB: 1, SUP: 1, SMALL: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1, UL: 1, OL: 1, LI: 1, SPAN: 1, CENTER: 1, HR: 1, CODE: 1, DETAILS: 1, SUMMARY: 1, BLOCKQUOTE: 1 };

    /** Net open-tag count for one line of HTML (void and self-closing tags ignored). */
    function mdHtmlDepth(line) {
      var depth = 0;
      var re = /<\/?([a-zA-Z][\w-]*)([^>]*)>/g;
      var match = re.exec(line);
      while (match) {
        var tag = match[1].toLowerCase();
        var closing = match[0].charAt(1) === "/";
        var selfClose = /\/>$/.test(match[0]);
        if (!MD_HTML_VOID[tag] && !selfClose) depth += closing ? -1 : 1;
        match = re.exec(line);
      }
      return depth;
    }

    /** Drop anything that could run code, keep the layout attributes READMEs use. */
    function mdSanitizeHtml(html, baseDir) {
      try {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var walk = function (node) {
          Array.prototype.slice.call(node.childNodes).forEach(function (child) {
            if (child.nodeType !== 1) return;
            if (!MD_HTML_ALLOWED[child.tagName]) { child.remove(); return; }
            Array.prototype.slice.call(child.attributes).forEach(function (attr) {
              var name = attr.name.toLowerCase();
              var value = String(attr.value || "");
              if (name.indexOf("on") === 0 || name === "style" || name === "srcdoc") child.removeAttribute(attr.name);
              else if ((name === "href" || name === "src") && /^\s*(javascript|data):/i.test(value) && !/^\s*data:image\//i.test(value)) child.removeAttribute(attr.name);
            });
            walk(child);
          });
        };
        walk(doc.body);
        Array.prototype.slice.call(doc.body.querySelectorAll("img")).forEach(function (img) {
          var src = img.getAttribute("src");
          if (src) img.setAttribute("src", mdAssetUrl(src, baseDir));
        });
        return doc.body.innerHTML;
      } catch (error) {
        return "";
      }
    }
    /**
     * Render markdown into a small element tree: headings, lists (ordered,
     * bulleted, task), tables, quotes, fenced code, rules, images and links.
     * @param {string} text - markdown source
     * @param {object} h - element factory
     * @returns {Array} nodes
     */
    /** Escape one line and wrap JSON tokens, for the inline contenteditable editor. */
    function jsonEditHtml(text) {
      var escape = function (value) {
        return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      };
      var token = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|\b(true|false|null)\b|([{}\[\],:])/g;
      return String(text || "").split("\n").map(function (line) {
        var out = "";
        var last = 0;
        var match = token.exec(line);
        while (match) {
          out += escape(line.slice(last, match.index));
          if (match[1] !== undefined) {
            out += '<span class="dfx-json-' + (match[2] ? "key" : "str") + '">' + escape(match[1]) + "</span>" + (match[2] ? escape(match[2]) : "");
          } else if (match[3] !== undefined) {
            out += '<span class="dfx-json-num">' + escape(match[3]) + "</span>";
          } else if (match[4] !== undefined) {
            out += '<span class="dfx-json-lit">' + escape(match[4]) + "</span>";
          } else {
            out += '<span class="dfx-json-punct">' + escape(match[5]) + "</span>";
          }
          last = match.index + match[0].length;
          match = token.exec(line);
        }
        return out + escape(line.slice(last));
      }).join("\n");
    }

    function renderMarkdown(text, h, baseDir) {
      // Markdown pasted out of rich editors (Yuque, Word) carries <font> wrappers
      // that a plain markdown renderer would show as literal text. Drop the tags
      // but keep their text so the preview stays readable.
      var cleaned = String(text || "")
        .replace(/<\/?font\b[^>]*>/gi, "")
        .replace(/<\/?span\b[^>]*>/gi, "")
        .replace(/<\/?o:p\b[^>]*>/gi, "")
        .replace(/<\/?xml\b[^>]*>/gi, "");
      var lines = cleaned.split(/\r?\n/);
      var out = [];
      var list = null;
      var listTag = "ul";
      var fence = null;
      var fenceLines = [];
      var fenceLang = "";
      var flushList = function (index) {
        if (!list) return;
        out.push(h(listTag, { key: "mdl" + index, className: "dfx-md-list" }, list));
        list = null;
      };
      var index = 0;
      while (index < lines.length) {
        var line = lines[index];
        if (line.slice(0, 3) === "\x60\x60\x60") {
          if (fence === null) {
            fence = "open";
            fenceLines = [];
            fenceLang = line.slice(3).trim();
          } else {
            flushList(index);
            out.push(h("div", { key: "mdf" + index, className: "dfx-md-fence" },
              fenceLang ? h("span", { className: "dfx-md-lang" }, fenceLang) : null,
              h("pre", { className: "dfx-pre dfx-md-pre" }, fenceLines.join("\n"))));
            fence = null;
            fenceLines = [];
            fenceLang = "";
          }
          index += 1;
          continue;
        }
        if (fence !== null) { fenceLines.push(line); index += 1; continue; }

        var htmlTag = line.match(/^\s*<([a-zA-Z][\w-]*)/);
        if (htmlTag && MD_HTML_BLOCKS[htmlTag[1].toLowerCase()]) {
          flushList(index);
          var htmlLines = [];
          var htmlDepth = 0;
          var htmlCursor = index;
          while (htmlCursor < lines.length) {
            var htmlLine = lines[htmlCursor];
            if (htmlLines.length > 0 && htmlDepth <= 0 && htmlLine.trim() === "") break;
            htmlLines.push(htmlLine);
            htmlDepth += mdHtmlDepth(htmlLine);
            htmlCursor += 1;
            if (htmlDepth <= 0 && /^\s*<\/(div|table|p|h[1-6]|ul|ol|center|section|details)>\s*$/.test(htmlLine.trim())) break;
          }
          out.push(h("div", {
            key: "mdh" + index,
            className: "dfx-md-html",
            dangerouslySetInnerHTML: { __html: mdSanitizeHtml(htmlLines.join("\n"), baseDir) },
          }));
          index = htmlCursor;
          continue;
        }

        var head = line.match(/^(#{1,6})\s+(.*)$/);
        if (head) {
          flushList(index);
          out.push(h("h" + (head[1].length + 2), { key: "md" + index, className: "dfx-md-h" }, markdownInline(head[2], h, baseDir)));
          index += 1;
          continue;
        }

        var align = line.indexOf("|") >= 0 && index + 1 < lines.length ? markdownTableAlign(lines[index + 1]) : null;
        if (align) {
          flushList(index);
          var header = markdownTableRow(line);
          var body = [];
          var cursor = index + 2;
          while (cursor < lines.length && lines[cursor].indexOf("|") >= 0 && lines[cursor].trim() !== "") {
            body.push(markdownTableRow(lines[cursor]));
            cursor += 1;
          }
          out.push(h("div", { key: "mdt" + index, className: "dfx-tablewrap dfx-md-table" },
            h("table", { className: "dfx-table" },
              h("thead", null, h("tr", null, header.map(function (cell, cellIndex) {
                return h("th", { key: "th" + cellIndex, style: { textAlign: align[cellIndex] || "left" } }, markdownInline(cell, h, baseDir));
              }))),
              h("tbody", null, body.map(function (cells, rowIndex) {
                return h("tr", { key: "tr" + rowIndex }, cells.map(function (cell, cellIndex) {
                  return h("td", { key: "td" + cellIndex, style: { textAlign: align[cellIndex] || "left" } }, markdownInline(cell, h, baseDir));
                }));
              })))));
          index = cursor;
          continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
          flushList(index);
          out.push(h("hr", { key: "mdhr" + index, className: "dfx-md-hr" }));
          index += 1;
          continue;
        }

        var task = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
        if (task) {
          if (!list) { list = []; listTag = "ul"; }
          list.push(h("li", { key: "mdi" + index, className: "dfx-md-task" },
            h("span", { className: "dfx-md-check" + (task[1] === " " ? "" : " dfx-md-check--on"), "aria-hidden": "true" }, task[1] === " " ? "" : "✓"),
            markdownInline(task[2], h, baseDir)));
          index += 1;
          continue;
        }

        var bullet = line.match(/^(\s*)[-*+]\s+(.*)$/);
        if (bullet) {
          if (!list) { list = []; listTag = "ul"; }
          else if (listTag !== "ul") { flushList(index); list = []; listTag = "ul"; }
          var level = Math.floor(bullet[1].replace(/\t/g, "  ").length / 2);
          list.push(h("li", { key: "mdi" + index, style: level ? { marginLeft: (level * 12) + "px" } : undefined }, markdownInline(bullet[2], h, baseDir)));
          index += 1;
          continue;
        }

        var ordered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
        if (ordered) {
          if (!list) { list = []; listTag = "ol"; }
          else if (listTag !== "ol") { flushList(index); list = []; listTag = "ol"; }
          list.push(h("li", { key: "mdo" + index }, markdownInline(ordered[2], h, baseDir)));
          index += 1;
          continue;
        }

        flushList(index);
        var quote = line.match(/^>\s?(.*)$/);
        if (quote) {
          out.push(h("blockquote", { key: "md" + index, className: "dfx-md-quote" }, markdownInline(quote[1], h, baseDir)));
          index += 1;
          continue;
        }
        if (line.trim() === "") { index += 1; continue; }
        var image = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (image) {
          out.push(h("img", { key: "mdi" + index, className: "dfx-md-img", src: mdAssetUrl(image[2], baseDir), alt: image[1], loading: "lazy" }));
          index += 1;
          continue;
        }
        out.push(h("p", { key: "md" + index, className: "dfx-md-p" }, markdownInline(line, h, baseDir)));
        index += 1;
      }
      flushList("end");
      if (fence !== null && fenceLines.length > 0) {
        out.push(h("div", { key: "mdf-end", className: "dfx-md-fence" },
          fenceLang ? h("span", { className: "dfx-md-lang" }, fenceLang) : null,
          h("pre", { className: "dfx-pre dfx-md-pre" }, fenceLines.join("\n"))));
      }
      return out;
    }

    /** One JSON value as a coloured token, with long strings clipped. */
    function jsonTokenOf(value) {
      if (value === null) return { kind: "null", text: "null" };
      if (typeof value === "string") {
        var quoted = JSON.stringify(value);
        if (quoted.length > 180) return { kind: "str", text: quoted.slice(0, 180) + "…\"", full: quoted };
        return { kind: "str", text: quoted };
      }
      if (typeof value === "number") return { kind: "num", text: String(value) };
      return { kind: "bool", text: String(value) };
    }

    /**
     * Pretty-print parsed JSON into source lines, recording the line range of
     * every branch so the viewer can fold it like an editor.
     * @param {*} value - parsed JSON
     * @param {number} budget - maximum output lines
     * @returns {object} { lines, folds, truncated }
     */
    function jsonSourceOf(value, budget) {
      var lines = [];
      var folds = [];
      var left = budget;
      var truncated = false;
      var punct = function (text) { return { kind: "punct", text: text }; };
      var walk = function (node, key, depth, isLast, isIndex) {
        if (left <= 0) { truncated = true; return; }
        left -= 1;
        var head = [];
        if (key !== null && !isIndex) {
          head.push({ kind: "key", text: JSON.stringify(key) });
          head.push(punct(": "));
        }
        var tail = isLast ? [] : [punct(",")];
        if (node && typeof node === "object") {
          var isArray = Array.isArray(node);
          var keys = isArray ? node.map(function (_, index) { return index; }) : Object.keys(node);
          if (keys.length === 0) {
            lines.push({ depth: depth, tokens: head.concat([punct(isArray ? "[]" : "{}")], tail) });
            return;
          }
          var open = lines.length;
          lines.push({
            depth: depth,
            tokens: head.concat([punct(isArray ? "[" : "{")]),
            tail: (isArray ? "]" : "}") + (isLast ? "" : ","),
          });
          keys.forEach(function (childKey, index) {
            walk(node[childKey], String(childKey), depth + 1, index === keys.length - 1, isArray);
          });
          var close = lines.length;
          lines.push({ depth: depth, tokens: [punct(isArray ? "]" : "}")].concat(tail) });
          lines[open].end = close;
          folds.push(open);
          return;
        }
        var token = jsonTokenOf(node);
        lines.push({ depth: depth, tokens: head.concat([{ kind: token.kind, text: token.text, full: token.full }], tail) });
      };
      walk(value, null, 0, true, false);
      return { lines: lines, folds: folds, truncated: truncated };
    }

    /**
     * Parse delimited text into a capped table of cells.
     * @param {string} text - csv/tsv source
     * @param {string} delimiter - "," or a tab
     * @returns {Array<Array<string>>} rows
     */
    function parseDelimited(text, delimiter) {
      var rows = [];
      var cell = "";
      var row = [];
      var quoted = false;
      var source = String(text || "");
      for (var i = 0; i < source.length; i += 1) {
        var ch = source.charAt(i);
        if (quoted) {
          if (ch === '"') {
            if (source.charAt(i + 1) === '"') { cell += '"'; i += 1; }
            else quoted = false;
          } else cell += ch;
          continue;
        }
        if (ch === '"') { quoted = true; continue; }
        if (ch === delimiter) { row.push(cell); cell = ""; continue; }
        if (ch === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          if (rows.length >= 200) return rows;
          continue;
        }
        if (ch === "\r") continue;
        cell += ch;
      }
      if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }
      return rows.slice(0, 200);
    }

    /**
     * GET a host route and decode JSON.
     * @param {string} route - route suffix
     * @param {object} params - query parameters
     * @returns {Promise<object>} { ok, body }
     */
    function apiGet(route, params, options) {
      var search = new URLSearchParams(params || {}).toString();
      var init = Object.assign({ headers: { accept: "application/json" } }, options || {});
      return fetch(API + route + (search ? "?" + search : ""), init)
        .then(function (response) {
          return response.json().then(function (body) { return { ok: response.ok, body: body }; }, function () {
            var hint = response.status === 404
              ? t("宿主还没有这个接口，请重启 DSH 后再试")
              : t("响应无法解析") + " (HTTP " + String(response.status) + ")";
            return { ok: false, body: { message: hint } };
          });
        });
    }

    /**
     * POST a host route, with an optional JSON body.
     * @param {string} route - route suffix
     * @param {object} params - query parameters
     * @param {object} body - JSON body
     * @returns {Promise<object>} { ok, body }
     */
    function apiPost(route, params, body) {
      var search = new URLSearchParams(params || {}).toString();
      return fetch(API + route + (search ? "?" + search : ""), {
        method: "POST",
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      }).then(function (response) {
        return response.json().then(function (payload) { return { ok: response.ok, body: payload }; }, function () {
          return { ok: false, body: { message: t("响应无法解析") } };
        });
      });
    }

    /**
     * Upload one File into a folder, streaming it through the host.
     * @param {string} dirPath - destination directory
     * @param {File} file - browser file
     * @param {(loaded: number, total: number) => void} onProgress - byte callback
     * @returns {Promise<object>} { ok, body }
     */
    function apiUpload(dirPath, file, onProgress) {
      return new Promise(function (resolve) {
        var url = API + "/upload?path=" + encodeURIComponent(dirPath) + "&name=" + encodeURIComponent(file.name);
        var xhr = new XMLHttpRequest();
        xhr.open("POST", url);
        if (onProgress) {
          xhr.upload.onprogress = function (event) {
            if (event.lengthComputable) onProgress(event.loaded, event.total);
          };
        }
        xhr.onload = function () {
          var body;
          try { body = JSON.parse(xhr.responseText); } catch (error) { body = { message: t("响应无法解析") }; }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, body: body });
        };
        xhr.onerror = function () { resolve({ ok: false, body: { message: t("上传失败") } }); };
        xhr.send(file);
      });
    }

    /**
     * Save the editor's text back to the host.
     * @param {string} targetPath - file path
     * @param {string} text - new contents
     * @returns {Promise<object>} { ok, body }
     */
    function apiWrite(targetPath, text, version) {
      return apiPost("/write", { path: targetPath }, { text: text, version: version || null });
    }

    /**
     * Ask the host to zip a set of paths beside themselves.
     * @param {string[]} sources - absolute paths
     * @returns {Promise<object>} { ok, body }
     */
    function apiArchive(sources) {
      return apiPost("/archive", {}, { sources: sources });
    }

    /**
     * Ask the host to unpack a .zip beside itself.
     * @param {string} targetPath - archive path
     * @returns {Promise<object>} { ok, body }
     */
    function apiExtract(targetPath) {
      return apiPost("/extract", {}, { path: targetPath });
    }

    /**
     * Read git decorations for a folder.
     * @param {string} dirPath - directory
     * @returns {Promise<object>} { ok, body }
     */
    function apiGit(dirPath) {
      return apiGet("/git", { path: dirPath });
    }

    /**
     * Send a file to the browser's download shelf through an anchor click.
     * @param {string} targetPath - file path
     * @returns {void}
     */
    function downloadFile(targetPath) {
      var link = document.createElement("a");
      link.href = API + "/download?path=" + encodeURIComponent(targetPath);
      link.rel = "noopener";
      link.download = "";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }

    /**
     * Shorten an absolute path against the browsing root.
     * @param {string} targetPath - absolute path
     * @param {string} rootPath - root to strip
     * @returns {string} relative path
     */
    function relativeTo(targetPath, rootPath) {
      if (!rootPath) return targetPath;
      if (targetPath === rootPath) return ".";
      var prefix = rootPath.endsWith("/") ? rootPath : rootPath + "/";
      return targetPath.startsWith(prefix) ? targetPath.slice(prefix.length) : targetPath;
    }

    /**
     * Sidebar entry icon: the folder glyph at the size the sidebar asks for.
     * @param {object} props - sidebar icon share
     * @returns {object} svg element
     */
    function PanelIcon(props) {
      return glyph("railFolder", props && typeof props.size === "number" ? props.size : 18);
    }

    /**
     * Single-line input dialog used for rename / new folder / new file.
     * @param {object} props - title, label, value, confirmLabel, busy, onCancel, onSubmit
     * @returns {object} dialog element
     */
    /**
     * Folder picker for copy/move: a lazily expanded tree of directories.
     * @param {object} props - { mode, root, onCancel, onConfirm }
     * @returns {object} dialog element
     */
    function TransferDialog(props) {
      var root = props.root || "/";
      var sep = root.indexOf("\\") >= 0 ? "\\" : "/";
      var [selected, setSelected] = useState(root);
      var [children, setChildren] = useState({});
      var [expanded, setExpanded] = useState({});
      var [loading, setLoading] = useState({});
      var [busy, setBusy] = useState(false);
      var [note, setNote] = useState("");
      var [conflict, setConflict] = useState("overwrite");
      var [showHidden, setShowHidden] = useState(false);
      var treeRef = useRef(null);

      var load = function (path) {
        setLoading(function (current) { var next = Object.assign({}, current); next[path] = true; return next; });
        apiGet("/list", { path: path, meta: "0" }).then(function (result) {
          if (!result.ok) throw new Error(t((result.body && result.body.message) || "无法读取文件夹"));
          var dirs = (result.body.entries || []).filter(function (entry) { return entry.dir; });
          dirs.sort(function (left, right) { return String(left.name).localeCompare(String(right.name), undefined, { numeric: true }); });
          setChildren(function (current) { var next = Object.assign({}, current); next[path] = dirs; return next; });
        }).catch(function (failure) {
          setChildren(function (current) { var next = Object.assign({}, current); next[path] = []; return next; });
          setNote(String((failure && failure.message) || failure));
        }).then(function () {
          setLoading(function (current) { var next = Object.assign({}, current); next[path] = false; return next; });
        });
      };

      var markExpanded = function (path, open) {
        setExpanded(function (current) { var next = Object.assign({}, current); next[path] = open; return next; });
      };

      var revealPath = function (path) {
        if (!path) return;
        var prefix = path.indexOf(root) === 0 ? path : root;
        var rest = prefix.slice(root.length).replace(/^[\\/]+/, "");
        var parts = rest ? rest.split(/[\\/]/) : [];
        var chain = [root];
        var current = root;
        parts.forEach(function (part) {
          current = current.replace(/[\\/]$/, "") + sep + part;
          chain.push(current);
        });
        chain.forEach(function (entry) {
          if (children[entry] === undefined) load(entry);
          markExpanded(entry, true);
        });
        setSelected(prefix);
      };

      useEffect(function () {
        markExpanded(root, true);
        load(root);
        if (treeRef.current) treeRef.current.focus();
      }, []);

      var toggle = function (path) {
        var open = !expanded[path];
        markExpanded(path, open);
        if (open && children[path] === undefined) load(path);
      };

      var makeFolder = function () {
        setBusy(true);
        setNote("");
        apiPost("/mkdir", { path: selected, name: t("新建文件夹") }, {}).then(function (result) {
          setBusy(false);
          if (!result.ok) { setNote(t((result.body && result.body.message) || "新建文件夹失败")); return; }
          var created = result.body && result.body.path;
          setNote(tf("已新建文件夹：{name}", { name: (result.body && result.body.name) || t("新建文件夹") }));
          load(selected);
          if (created) revealPath(created);
        }).catch(function (failure) {
          setBusy(false);
          setNote(String((failure && failure.message) || failure));
        });
      };

      var crumbs = [];
      var rest = selected === root ? "" : selected.slice(root.length).replace(/^[\\/]+/, "");
      crumbs.push({ label: t("主目录"), path: root });
      var walked = root;
      (rest ? rest.split(/[\\/]/) : []).forEach(function (part) {
        walked = walked.replace(/[\\/]$/, "") + sep + part;
        crumbs.push({ label: part, path: walked });
      });

      var visiblePaths = [];
      var rows = [];
      var renderNode = function (path, label, depth, isRoot) {
        visiblePaths.push(path);
        var open = !!expanded[path];
        var allKids = children[path];
        var kids = allKids
          ? allKids.filter(function (child) { return showHidden || String(child.name).charAt(0) !== "."; })
          : allKids;
        rows.push(h("div", {
          key: "tf-" + path,
          className: "dfx-transfer-row" + (selected === path ? " is-on" : "") + (isRoot ? " is-root" : ""),
          role: "treeitem",
          "aria-expanded": open ? "true" : "false",
          title: path,
          style: { paddingLeft: (8 + depth * 16) + "px" },
          onClick: function () { setSelected(path); if (treeRef.current) treeRef.current.focus(); },
          onDoubleClick: function () { toggle(path); },
        },
          h("button", {
            type: "button",
            className: "dfx-transfer-twist" + (open ? " is-open" : ""),
            "aria-label": open ? t("折叠") : t("展开"),
            onClick: function (event) { event.stopPropagation(); toggle(path); },
          }, glyph("chevron", 11)),
          glyph("folder", 14),
          h("span", { className: "nm" }, label),
          isRoot ? h("span", { className: "tag" }, path) : null));
        if (!open) return;
        if (loading[path]) {
          rows.push(h("div", { key: "tf-load-" + path, className: "dfx-transfer-loading", style: { paddingLeft: (26 + depth * 16) + "px" } }, t("加载中…")));
          return;
        }
        if (kids === undefined) return;
        if (kids.length === 0) {
          var message = allKids && allKids.length > 0 && !showHidden ? t("隐藏文件夹已折叠") : t("没有子文件夹");
          rows.push(h("div", { key: "tf-empty-" + path, className: "dfx-transfer-loading", style: { paddingLeft: (26 + depth * 16) + "px" } }, message));
          return;
        }
        kids.forEach(function (child) { renderNode(child.path, child.name, depth + 1, false); });
      };
      renderNode(root, t("主目录"), 0, true);

      var quickPlaces = (props.places || []).filter(function (item) {
        return item && item.path && String(item.path).indexOf(root) === 0;
      }).slice(0, 4);

      var onTreeKey = function (event) {
        if (event.key === "Escape") { event.preventDefault(); props.onCancel(); return; }
        if (event.key === "Enter") { event.preventDefault(); props.onConfirm(selected, conflict); return; }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        var index = visiblePaths.indexOf(selected);
        var next = event.key === "ArrowDown" ? index + 1 : index - 1;
        if (next < 0) next = 0;
        if (next >= visiblePaths.length) next = visiblePaths.length - 1;
        if (visiblePaths[next]) setSelected(visiblePaths[next]);
      };

      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onCancel(); },
      },
        h("div", { className: "dfx-dialog dfx-transfer-dialog", role: "dialog", "aria-modal": "true", "aria-label": props.mode === "copy" ? t("复制到") : t("移动到") },
          h("div", { className: "dfx-transfer-head" },
            h("span", { className: "dfx-transfer-icon" }, glyph("folder", 18)),
            h("div", { className: "dfx-transfer-titles" },
              h("b", null, props.mode === "copy" ? t("复制到") : t("移动到")),
              h("small", null, props.mode === "copy"
                ? tf("将 {n} 个项目复制到以下位置", { n: String(props.count || 1) })
                : tf("将 {n} 个项目移动到以下位置", { n: String(props.count || 1) }))),
            h("button", { type: "button", className: "dfx-transfer-close", onClick: props.onCancel, title: t("关闭") }, "×")),
          h("div", { className: "dfx-transfer-crumbs" },
            crumbs.map(function (crumb, index) {
              return [
                index ? h("span", { key: "c-sep-" + index, className: "sep" }, "›") : null,
                h("button", {
                  key: "c-" + index, type: "button",
                  className: "crumb" + (index === crumbs.length - 1 ? " cur" : ""),
                  title: crumb.path,
                  onClick: function () { revealPath(crumb.path); },
                }, crumb.label),
              ];
            })),
          h("div", { className: "dfx-transfer-tools" },
            h("button", { type: "button", className: "dfx-transfer-btn primary", disabled: busy, onClick: makeFolder }, glyph("folderPlus", 13), t("新建文件夹")),
            h("button", { type: "button", className: "dfx-transfer-btn", onClick: function () { setNote(""); load(selected); } }, glyph("refresh", 13), t("刷新")),
            h("span", { className: "sp" }),
            h("button", { type: "button", className: "dfx-transfer-btn", onClick: function () { setShowHidden(!showHidden); } }, glyph(showHidden ? "eye" : "hidden", 13), showHidden ? t("不显示隐藏文件夹") : t("显示隐藏文件夹"))),
          quickPlaces.length ? h("div", { className: "dfx-transfer-quick" },
            h("span", null, t("快捷位置")),
            quickPlaces.map(function (item) {
              return h("button", { key: item.id || item.path, type: "button", onClick: function () { revealPath(item.path); } }, item.label || basenameOf(item.path));
            })) : null,
          h("div", { className: "dfx-transfer-tree", role: "tree", tabIndex: 0, ref: treeRef, onKeyDown: onTreeKey },
            h("div", { className: "dfx-transfer-tree-inner" }, rows)),
          note ? h("div", { className: "dfx-transfer-hint" }, note) : null,
          h("div", { className: "dfx-transfer-conflict" },
            h("span", { className: "lb" }, t("文件已存在时：")),
            h("div", { className: "dfx-transfer-seg" },
              [
                { id: "skip", label: t("跳过") },
                { id: "overwrite", label: t("覆盖") },
                { id: "keep", label: t("保留") },
              ].map(function (option) {
                return h("button", {
                  key: option.id, type: "button",
                  className: conflict === option.id ? "on" : undefined,
                  "aria-pressed": conflict === option.id ? "true" : "false",
                  onClick: function () { setConflict(option.id); },
                }, option.label);
              }))),
          h("div", { className: "dfx-dialog-actions dfx-transfer-actions" },
            h("button", { type: "button", className: "dfx-btn", onClick: props.onCancel }, t("取消")),
            h("button", {
              type: "button", className: "dfx-btn dfx-btn--primary",
              disabled: busy,
              onClick: function () { props.onConfirm(selected, conflict); },
            }, props.mode === "copy" ? t("复制到此处") : t("移动到此处")))));
    }

    /**
     * Search settings popover: keyword, scope, content mode, type and size.
     */
    function SearchFilterPanel(props) {
      var [keyword, setKeyword] = useState(props.query || "");
      var [scope, setScope] = useState(props.deep ? "deep" : "current");
      var previousScopeRef = useRef(scope);
      var [mode, setMode] = useState(props.mode === "content" ? "content" : "name");
      var [type, setType] = useState(props.type || "all");
      var [unit, setUnit] = useState(props.unit || "MB");
      var [min, setMin] = useState(props.minBytes != null ? String(props.minBytes / unitFactor(props.unit || "MB")) : "");
      var [max, setMax] = useState(props.maxBytes != null ? String(props.maxBytes / unitFactor(props.unit || "MB")) : "");

      var setUnitAndConvert = function (next) {
        var from = unitFactor(unit);
        var to = unitFactor(next);
        if (from !== to) {
          if (String(min).trim()) setMin(String(Math.round((Number(min) * from / to) * 100) / 100));
          if (String(max).trim()) setMax(String(Math.round((Number(max) * from / to) * 100) / 100));
        }
        setUnit(next);
      };

      var apply = function () {
        var minBytes = String(min).trim() === "" ? null : Math.round(Number(min) * unitFactor(unit));
        var maxBytes = String(max).trim() === "" ? null : Math.round(Number(max) * unitFactor(unit));
        if (minBytes != null && (!isFinite(minBytes) || minBytes < 0)) minBytes = null;
        if (maxBytes != null && (!isFinite(maxBytes) || maxBytes < 0)) maxBytes = null;
        if (minBytes != null && maxBytes != null && minBytes > maxBytes) {
          var swap = minBytes; minBytes = maxBytes; maxBytes = swap;
        }
        props.onApply({
          query: keyword,
          deep: scope === "deep" || mode === "content",
          mode: mode,
          type: type,
          minBytes: minBytes,
          maxBytes: maxBytes,
          unit: unit,
        });
      };

      return h("div", {
        className: "dfx-searchpanel",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": t("搜索设置"),
        style: props.style,
        onMouseDown: function (event) { event.stopPropagation(); },
      },
        h("div", { className: "dfx-searchpanel-head" },
          h("b", null, t("筛选")),
          h("button", { type: "button", className: "dfx-searchpanel-close", onClick: props.onClose, title: t("关闭") }, "×")),
        h("div", { className: "dfx-searchpanel-body" },
          h("label", { className: "dfx-searchpanel-field" },
            h("span", { className: "dfx-searchpanel-label" }, t("关键词")),
            h("input", {
              className: "dfx-searchpanel-input",
              value: keyword,
              placeholder: t("请输入"),
              onChange: function (event) { setKeyword(event.target.value); },
            })),
          h("label", { className: "dfx-searchpanel-field" },
            h("span", { className: "dfx-searchpanel-label" }, t("搜索范围")),
            h("span", { className: "dfx-searchpanel-ctl" },
              h("select", {
                value: scope,
                disabled: mode === "content",
                onChange: function (event) {
                  setScope(event.target.value);
                  previousScopeRef.current = event.target.value;
                },
              },
                h("option", { value: "current" }, t("当前文件夹")),
                h("option", { value: "deep" }, t("当前文件夹及子文件夹"))),
              glyph("chevronDown", 12))),
          h("label", { className: "dfx-searchpanel-field" },
            h("span", { className: "dfx-searchpanel-label" }, t("搜索内容")),
            h("span", { className: "dfx-searchpanel-ctl" },
              h("select", {
                value: mode,
                onChange: function (event) {
                  var next = event.target.value;
                  if (next === "content") {
                    previousScopeRef.current = scope;
                    setScope("deep");
                  } else if (mode === "content") {
                    setScope(previousScopeRef.current || "current");
                  }
                  setMode(next);
                },
              },
                h("option", { value: "name" }, t("文件名")),
                h("option", { value: "content" }, t("文件内容"))),
              glyph("chevronDown", 12))),
          h("label", { className: "dfx-searchpanel-field" },
            h("span", { className: "dfx-searchpanel-label" }, t("类型")),
            h("span", { className: "dfx-searchpanel-ctl" },
              h("select", {
                value: type,
                onChange: function (event) { setType(event.target.value); },
              },
                h("option", { value: "all" }, t("全部")),
                h("option", { value: "folder" }, t("文件夹")),
                h("option", { value: "doc" }, t("文档")),
                h("option", { value: "image" }, t("图片")),
                h("option", { value: "video" }, t("视频")),
                h("option", { value: "audio" }, t("音频")),
                h("option", { value: "archive" }, t("压缩包")),
                h("option", { value: "other" }, t("其他"))),
              glyph("chevronDown", 12))),
          h("div", { className: "dfx-searchpanel-field" },
            h("div", { className: "dfx-searchpanel-size-head" },
              h("span", { className: "dfx-searchpanel-label" }, t("大小")),
              h("span", { className: "dfx-searchpanel-ctl dfx-searchpanel-unit" },
                h("select", {
                  value: unit,
                  onChange: function (event) { setUnitAndConvert(event.target.value); },
                }, ["B", "KB", "MB", "GB"].map(function (item) { return h("option", { key: item, value: item }, item); })),
                glyph("chevronDown", 12))),
            h("div", { className: "dfx-searchpanel-size-row" },
              h("label", { className: "dfx-searchpanel-size-box" },
                h("input", { value: min, placeholder: t("最小值"), inputMode: "decimal", onChange: function (event) { setMin(event.target.value); } }),
                h("span", null, unit)),
              h("span", { className: "dfx-searchpanel-dash" }, "—"),
              h("label", { className: "dfx-searchpanel-size-box" },
                h("input", { value: max, placeholder: t("最大值"), inputMode: "decimal", onChange: function (event) { setMax(event.target.value); } }),
                h("span", null, unit))))),
        h("div", { className: "dfx-searchpanel-actions" },
          h("button", {
            type: "button", className: "dfx-btn",
            onClick: function () {
              setKeyword(""); setScope("current"); previousScopeRef.current = "current";
              setMode("name"); setType("all"); setUnit("MB"); setMin(""); setMax("");
            },
          }, t("重置")),
          h("button", { type: "button", className: "dfx-btn dfx-btn--primary", onClick: apply }, t("确定"))));
    }

    function PromptDialog(props) {
      var [value, setValue] = useState(props.value || "");
      var inputRef = useRef(null);

      useEffect(function () {
        var node = inputRef.current;
        if (!node) return;
        node.focus();
        var dot = value.lastIndexOf(".");
        if (dot > 0) node.setSelectionRange(0, dot);
        else node.select();
      }, []);

      var submit = function () {
        var text = String(value).trim();
        if (!text || props.busy) return;
        props.onSubmit(text);
      };

      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onCancel(); },
      },
        h("div", { className: "dfx-dialog", role: "dialog", "aria-modal": "true", "aria-label": props.title },
          h("div", { className: "dfx-dialog-title" }, props.title),
          props.label ? h("div", { className: "dfx-dialog-label" }, props.label) : null,
          h("input", {
            ref: inputRef,
            className: "dfx-dialog-input",
            value: value,
            spellCheck: false,
            autoComplete: "off",
            onChange: function (event) { setValue(event.target.value); },
            onKeyDown: function (event) {
              if (event.key === "Enter") { event.preventDefault(); submit(); }
              else if (event.key === "Escape") { event.preventDefault(); props.onCancel(); }
            },
          }),
          h("div", { className: "dfx-dialog-actions" },
            h("button", { type: "button", className: "dfx-btn", onClick: props.onCancel }, t("取消")),
            h("button", {
              type: "button",
              className: "dfx-btn dfx-btn--primary",
              disabled: props.busy || String(value).trim().length === 0,
              onClick: submit,
            }, props.confirmLabel || t("确定")))));
    }

    /**
     * About dialog: what the plugin is, which version, who made it.
     * @param {object} props - meta, onClose
     * @returns {object} dialog element
     */
    function AboutDialog(props) {
      var meta = props.meta || {};
      var author = meta.author && typeof meta.author === "object" ? meta.author : null;
      var repoHref = String((meta.repository && meta.repository.url) || "git+https://github.com/MaxBill/dsh-file-explorer.git")
        .replace(/^git\+/, "").replace(/\.git$/, "");
      var repoShort = repoHref.replace(/^https?:\/\//, "");
      var authorName = (author && author.name) || (typeof meta.author === "string" ? meta.author : "MaxBill");
      var version = meta.version || "—";
      var build = meta.build ? "（build " + meta.build + "）" : "";
      var rows = [
        { label: t("作者"), glyph: "user", value: authorName, text: true },
        { label: t("版本"), glyph: "tag", value: version + build },
        { label: t("仓库地址"), glyph: "link", value: repoShort, href: repoHref },
      ];
      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onClose(); },
      },
        h("div", { className: "dfx-dialog dfx-about", role: "dialog", "aria-modal": "true", "aria-label": t("关于 文件管理器") },
          h("div", { className: "dfx-about-head" },
            h("button", {
              type: "button",
              className: "dfx-about-close",
              "aria-label": t("关闭关于"),
              onClick: props.onClose,
            }, glyph("close", 16)),
            h("div", { className: "dfx-about-badge" }, icon(SHAPES.appIcon, 54)),
            h("h2", { className: "dfx-about-name" }, t("文件管理器")),
            h("span", { className: "dfx-about-version" }, "v" + version)),
          h("div", { className: "dfx-about-body" },
            h("p", { className: "dfx-about-blurb" }, t("浏览 · 预览 · 编辑 · 整理 —— 并把文件直接交给 Agent")),
            h("div", { className: "dfx-about-rows" }, rows.map(function (row) {
              var valueNode = row.href
                ? h("a", {
                    className: "dfx-about-value dfx-about-link",
                    href: row.href,
                    title: row.href,
                    target: "_blank",
                    rel: "noreferrer noopener",
                    onMouseDown: function (event) { event.stopPropagation(); },
                  }, row.value)
                : h("span", { className: "dfx-about-value" + (row.text ? " dfx-about-value--text" : "") }, row.value);
              return h("div", { key: row.label, className: "dfx-about-row" },
                h("span", { className: "dfx-about-ico" }, glyph(row.glyph, 16)),
                h("div", { className: "dfx-about-text" },
                  h("span", { className: "dfx-about-label" }, row.label),
                  valueNode));
            }))),
          h("div", { className: "dfx-about-foot" },
            "© " + new Date().getFullYear() + " " + authorName + " · " + (meta.license || "Apache-2.0"))));
    }

    /**
     * Settings window opened from 更多 → 选项: display toggles plus the
     * folder-transition animation switch and effect picker.
     * @param {object} props - showHidden, view, paneVisible, paneMode, anim, callbacks
     * @returns {object} dialog element
     */
    /** Title shown above the settings pane for each navigation tab. */
    function settingsTabTitle(tab) {
      if (tab === "general") return t("通用");
      if (tab === "appearance") return t("外观");
      if (tab === "sidebar") return t("侧栏");
      if (tab === "preview") return t("预览");
      if (tab === "tools") return t("工具");
      return t("关于");
    }

    /** One-line description under each tab title. */
    function settingsTabSub(tab) {
      if (tab === "general") return t("启动、语言与切换动画");
      if (tab === "appearance") return t("选择预设，或逐项微调");
      if (tab === "sidebar") return t("宽度、常用目录与右侧面板");
      if (tab === "preview") return t("右侧面板的默认行为");
      if (tab === "tools") return t("终端字号与 Git 标记");
      return t("版本信息与恢复默认");
    }

    /**
     * The settings centre: grouped navigation, searchable sections, layout
     * presets and auto-save. Replaces the earlier compact 选项 dialog.
     * @param {object} props - current values and their change handlers
     * @returns {object} dialog element
     */
    /** Title shown above each settings page. */
    function settingsTabSub(tab) {
      if (tab === "startup") return t("打开位置、恢复与隐藏文件");
      if (tab === "lang") return t("跟随系统语言，或手动指定");
      if (tab === "theme") return t("颜色、文字与玻璃材质");
      if (tab === "order") return t("布局、视图与文件显示");
      if (tab === "side") return t("宽度、常用目录与右侧面板");
      if (tab === "search") return t("Git 角标与文件变更");
      if (tab === "pane") return t("右侧面板的默认行为");
      if (tab === "term") return t("终端字号");
      if (tab === "keys") return t("当前版本支持的全部快捷键");
      if (tab === "updates") return t("检查更新与当前版本");
      return t("作者、许可与项目链接");
    }

    /**
     * The settings centre: grouped navigation with section cards, layout
     * presets, search and auto-save.
     * @param {object} props - current values plus their change handlers
     * @returns {object} dialog element
     */
    /** Whole-repository change list, grouped by git state. */
    function GitChangesDialog(props) {
      var groups = props.groups || [];
      var repoShort = String(props.repo || "").replace(/^.*\//, "");
      var branch = props.branch || "";
      var stateName = function (letter) {
        if (letter === "untracked") return t("未跟踪");
        if (letter === "conflict") return t("冲突");
        if (letter === "D") return t("已删除");
        if (letter === "R") return t("已重命名");
        if (letter === "A") return t("已暂存");
        return t("已修改");
      };
      var labelOf = function (letter) {
        if (letter === "untracked") return "U";
        if (letter === "conflict") return "!";
        return letter;
      };
      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onClose(); },
      },
        h("div", { className: "dfx-dialog dfx-changes", role: "dialog", "aria-modal": "true", "aria-label": t("变更") },
          h("div", { className: "dfx-changes-head" },
            h("span", { className: "dfx-changes-title" }, glyph("branch", 16), h("span", null, t("变更"))),
            h("span", { className: "dfx-changes-sub" }, repoShort + (branch ? " · " + branch : "")),
            h("button", { type: "button", className: "dfx-changes-close", "aria-label": t("关闭"), onClick: props.onClose }, glyph("close", 14))),
          h("div", { className: "dfx-changes-body" },
            groups.length === 0
              ? h("div", { className: "dfx-empty" }, t("工作区没有改动"))
              : groups.map(function (group) {
                return h("div", { key: group.id, className: "dfx-changes-section" },
                  h("div", { className: "dfx-changes-group" }, group.title, h("span", { className: "n" }, String(group.items.length))),
                  group.items.map(function (item) {
                    return h("button", {
                      key: item.path,
                      type: "button",
                      className: "dfx-changes-row",
                      title: item.rel,
                      onClick: function () { props.onOpen(item.path); },
                    },
                      h("span", { className: "dfx-git dfx-git--" + item.letter }, labelOf(item.letter)),
                      h("span", { className: "dfx-changes-path" }, item.rel),
                      h("span", { className: "dfx-changes-state" }, stateName(item.letter)),
                      h("span", { className: "dfx-changes-go" }, "\u203A"));
                  }));
              })),
          h("div", { className: "dfx-changes-foot" }, t("点击条目跳到所在目录；已删除的文件只会定位到父目录"))));
    }

    function OptionsDialog(props) {
      var anim = props.anim || ANIM_DEFAULT;
      var prefs = props.prefs || readPrefs();
      var stateTab = useState(props.initialTab || "theme");
      var tab = stateTab[0];
      var setTab = stateTab[1];
      var stateQuery = useState("");
      var query = stateQuery[0];
      var setQuery = stateQuery[1];
      useEffect(function () {
        if (!props.focusAccess) return undefined;
        setTab("startup");
        var focusTimer = setTimeout(function () {
          var row = document.querySelector('.dfx-set-row[data-set-row="accessMode"]');
          if (row && row.scrollIntoView) row.scrollIntoView({ block: "center" });
        }, 80);
        return function () { clearTimeout(focusTimer); };
      }, [props.focusAccess]);
      var stateClosed = useState({ advanced: true });
      var closed = stateClosed[0];
      var setClosed = stateClosed[1];
      var stateSavedAt = useState(0);
      var stateAccent = useState({ open: false, up: true, anchor: null, h: 220, s: .9, v: .95, draft: "" });
      var stateTermText = useState({ open: false, anchor: null });
      var stateRecent = useState(function () {
        try {
          var list = JSON.parse(localStorage.getItem("dsh-file-explorer:accent-recent") || "[]");
          return Array.isArray(list) ? list.slice(0, 5) : [];
        } catch (error) { return []; }
      });
      var savedAt = stateSavedAt[0];
      var setSavedAt = stateSavedAt[1];
      var stateUpdate = useState(null);
      var updateInfo = stateUpdate[0];
      var setUpdateInfo = stateUpdate[1];
      var stateUpdateMsg = useState("");
      var updateMsg = stateUpdateMsg[0];
      var setUpdateMsg = stateUpdateMsg[1];
      var stateUpdateBusy = useState(false);
      var updateBusy = stateUpdateBusy[0];
      var setUpdateBusy = stateUpdateBusy[1];
      var stateGlassRecent = useState([]);
      var glassRecent = stateGlassRecent[0];
      var setGlassRecent = stateGlassRecent[1];
      var stateGlassBusy = useState(false);
      var glassBusy = stateGlassBusy[0];
      var setGlassBusy = stateGlassBusy[1];
      var stateGlassError = useState("");
      var glassError = stateGlassError[0];
      var setGlassError = stateGlassError[1];
      var stateGlassPicker = useState({ open: false, anchor: null });
      var glassPicker = stateGlassPicker[0];
      var setGlassPicker = stateGlassPicker[1];
      var glassFileRef = useRef(null);
      var glassRecentUrlsRef = useRef([]);
      var revokeGlassRecentUrls = function () {
        glassRecentUrlsRef.current.forEach(function (url) {
          try { URL.revokeObjectURL(url); } catch (error) { /* already revoked */ }
        });
        glassRecentUrlsRef.current = [];
      };
      var replaceGlassRecent = function (rows) {
        revokeGlassRecentUrls();
        var next = (rows || []).map(function (row) {
          var url = URL.createObjectURL(row.blob);
          glassRecentUrlsRef.current.push(url);
          return Object.assign({}, row, { url: url });
        });
        setGlassRecent(next);
      };
      var reloadGlassRecent = function () {
        return glassImageMaintain(prefs.glassImageId).then(function (rows) {
          replaceGlassRecent(rows);
          return rows;
        }).catch(function () { return []; });
      };
      useEffect(function () {
        reloadGlassRecent();
        return function () { revokeGlassRecentUrls(); };
      }, []);
      var currentVersion = ((props.meta && props.meta.version) || props.version || "").replace(/^v/, "");
      var compareVer = function (a, b) {
        var pa = String(a).split(".").map(function (part) { return parseInt(part, 10) || 0; });
        var pb = String(b).split(".").map(function (part) { return parseInt(part, 10) || 0; });
        for (var i = 0; i < Math.max(pa.length, pb.length); i += 1) {
          if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
        }
        return 0;
      };
      /* Fallback: ask npm directly (the registry allows CORS) when the host
         route is missing, e.g. right after a plugin update before DSH restarts. */
      var checkDirect = function () {
        var name = (meta.name || "@maxbill/dsh-file-explorer").replace("/", "%2F");
        var mirrors = ["https://registry.npmjs.org", "https://registry.npmmirror.com"];
        var attempt = function (index) {
          if (index >= mirrors.length) {
            setUpdateBusy(false);
            setUpdateMsg(t("检查失败：网络不可用"));
            return;
          }
          fetch(mirrors[index] + "/" + name + "/latest", { headers: { accept: "application/json" } })
            .then(function (response) { return response.json(); })
            .then(function (info) {
              if (!info || !info.version) throw new Error("bad payload");
              setUpdateBusy(false);
              setUpdateInfo({
                current: currentVersion, latest: info.version,
                hasUpdate: compareVer(info.version, currentVersion) > 0,
                host: false,
              });
            })
            .catch(function () { attempt(index + 1); });
        };
        attempt(0);
      };
      var runCheck = function () {
        setUpdateBusy(true);
        setUpdateMsg("");
        apiGet("/update-check").then(function (result) {
          if (result.ok) {
            setUpdateBusy(false);
            setUpdateInfo(result.body);
            return;
          }
          checkDirect();
        }, function () { checkDirect(); });
      };
      var runInstall = function (force) {
        setUpdateBusy(true);
        setUpdateMsg("");
        apiPost("/update-install", {}, { confirm: "install", force: !!force }).then(function (result) {
          setUpdateBusy(false);
          if (result.ok) {
            setUpdateMsg(t("已安装") + " " + String((result.body && result.body.to) || "") + t("，重启 DSH 后生效"));
            setUpdateInfo(null);
            return;
          }
          var message = String((result.body && result.body.message) || t("更新失败"));
          if (!force && (message.indexOf("link") !== -1 || message.indexOf("链接") !== -1)) {
            if (window.confirm(message + "\n\n" + t("仍然更新？"))) { runInstall(true); return; }
          }
          setUpdateMsg(message);
        }, function (failure) {
          setUpdateBusy(false);
          setUpdateMsg(String((failure && failure.message) || failure));
        });
      };

      var installLatest = function () {
        if (!updateInfo || !updateInfo.hasUpdate) return;
        var latest = updateInfo.latest;
        if (!window.confirm(tf("更新到 {version}？安装后需要重启 DSH 生效。", { version: latest }))) return;
        runInstall(false);
      };

      useEffect(function () {
        if (prefs.autoCheck && !updateInfo) runCheck();
      }, []);
      var paneCurrent = props.paneVisible ? props.paneMode : "hidden";
      var meta = props.meta || {};
      var repoUrl = "";
      if (typeof meta.repository === "string") repoUrl = meta.repository;
      else if (meta.repository && typeof meta.repository.url === "string") repoUrl = meta.repository.url.replace(/^git\+/, "").replace(/\.git$/, "");
      var homeUrl = typeof meta.homepage === "string" ? meta.homepage : "";
      var authorName = meta.author && typeof meta.author === "object" ? (meta.author.name || "") : (meta.author || "");
      var descText = String(meta.description || "")
        .split("  \u00b7  ")[0]
        .split(" · ")[0]
        .replace(/^文件管理器\s*[:：]\s*/, "");
      var npmUrl = meta.name ? "https://www.npmjs.com/package/" + meta.name : "";
      var openUrl = function (url) { if (url) window.open(url, "_blank", "noopener,noreferrer"); };
      var repoReleases = repoUrl ? String(repoUrl).replace(/\/$/, "") + "/releases" : "";
      var latestEntry = VERSION_HISTORY[0];
      var stateHistOpen = useState({});
      var histOpen = stateHistOpen[0];
      var setHistOpen = stateHistOpen[1];
      var toggleHist = function (version) {
        setHistOpen(function (current) {
          var next = Object.assign({}, current);
          next[version] = !next[version];
          return next;
        });
      };
      var stateAccessConfirm = useState({ open: false, ack: false });
      var accessConfirm = stateAccessConfirm[0];
      var setAccessConfirm = stateAccessConfirm[1];
      var [accessSaving, setAccessSaving] = useState(false);
      var [accessError, setAccessError] = useState("");

      var touch = function () { setSavedAt(Date.now()); };
      var prefChange = function (patch) { touch(); if (props.onPrefs) props.onPrefs(patch); };
      /** Save the host-persisted access mode; the desktop proxy strips cookies. */
      var applyAccessMode = function (mode) {
        if (accessSaving) return;
        setAccessSaving(true);
        setAccessError("");
        apiPost("/access", {}, { mode: mode }).then(function (result) {
          setAccessSaving(false);
          if (!result.ok) {
            var reason = String((result.body && result.body.message) || t("未知错误"));
            setAccessError(tf("保存访问范围设置失败：{reason}", { reason: reason }));
            return;
          }
          prefChange({ accessMode: result.body && result.body.mode === "enhanced" ? "enhanced" : "default" });
        }, function (failure) {
          setAccessSaving(false);
          setAccessError(tf("保存访问范围设置失败：{reason}", { reason: String((failure && failure.message) || failure) }));
        });
      };
      /** Pick an access mode; choosing Enhanced asks for an explicit acknowledgement first. */
      var pickAccessMode = function (mode) {
        var current = prefs.accessMode === "enhanced" ? "enhanced" : "default";
        if (mode === current || accessSaving) return;
        if (mode === "enhanced") { setAccessConfirm({ open: true, ack: false }); return; }
        applyAccessMode("default");
      };
      var closeAccessConfirm = function () { setAccessConfirm({ open: false, ack: false }); };
      var confirmAccessMode = function () {
        if (!accessConfirm.ack || accessSaving) return;
        setAccessConfirm({ open: false, ack: false });
        applyAccessMode("enhanced");
      };

      var switchCtl = function (value, on, label) {
        return h("button", {
          type: "button",
          className: "dfx-switch",
          role: "switch",
          "aria-checked": value ? "true" : "false",
          "aria-label": label,
          onClick: function () { touch(); on(!value); },
        }, h("span", null));
      };

      var segCtl = function (items, current, on, label) {
        return h("div", { className: "dfx-seg", role: "group", "aria-label": label },
          items.map(function (item) {
            return h("button", {
              key: item.id,
              type: "button",
              disabled: item.disabled ? true : undefined,
              "aria-disabled": item.disabled ? "true" : undefined,
              title: item.disabled ? t("敬请期待！") : undefined,
              "data-tip": item.disabled ? t("敬请期待！") : undefined,
              className: item.disabled ? "dfx-seg-btn dfx-seg-btn--disabled" : undefined,
              "aria-pressed": current === item.id ? "true" : "false",
              onClick: item.disabled ? undefined : function () { touch(); on(item.id); },
            }, item.icon ? glyph(item.icon, 13) : null, t(item.label));
          }));
      };

      var START_LOCATIONS = [
        { id: "home", label: "主目录" },
        { id: "workspace", label: "工作区" },
        { id: "last", label: "上次目录" },
      ];
      var VIEW_CHOICES = VIEW_OPTIONS.map(function (option) { return { id: option.id, label: option.label, icon: option.icon }; });
      var GROUP_CHOICES = GROUP_STYLES.map(function (style) { return { id: style.id, label: style.label }; });
      var LANG_CHOICES = LANGUAGES.map(function (item) { return { id: item.id, label: item.label }; });
      var EFFECT_CHOICES = NAV_EFFECTS.map(function (effect) { return { id: effect.id, label: effect.label }; });
      var PANE_CHOICES = [
        { id: "hidden", label: "隐藏", icon: "close" },
        { id: "preview", label: "预览", icon: "eye" },
        { id: "info", label: "详情", icon: "info" },
      ];
      var THEMES = [{ id: "light", label: "浅色" }, { id: "dark", label: "深色" }, { id: "auto", label: "跟随 DSH" }];

      var PRESETS = [
        { id: "clean", label: "简洁", hint: "大图标 · 宽松间距", group: "card", density: "comfortable", iconSize: "large" },
        { id: "standard", label: "标准", hint: "适中密度 · 标准图标", group: "card", density: "standard", iconSize: "standard" },
        { id: "dense", label: "信息密集", hint: "紧凑行高 · 更多列", group: "grid", density: "compact", iconSize: "small" },
      ];
      var activePreset = null;
      PRESETS.forEach(function (preset) {
        // Presets describe material/density, not the active view. Switching
        // between icon, list and grouped views must keep the same preset.
        if (preset.group === props.groupStyle && preset.density === prefs.density && preset.iconSize === prefs.iconSize) activePreset = preset.id;
      });
      var applyPreset = function (preset) {
        touch();
        props.onGroupStyle(preset.group);
        if (props.onPrefs) props.onPrefs({ density: preset.density, iconSize: preset.iconSize });
      };

      var modeCtl = h("div", { className: "dfx-mode" }, THEMES.map(function (theme) {
        return h("button", {
          key: theme.id,
          type: "button",
          className: "dfx-mode-btn dfx-mode-btn--" + theme.id + (prefs.theme === theme.id ? " is-on" : ""),
          "aria-pressed": prefs.theme === theme.id ? "true" : "false",
          onClick: function () { prefChange({ theme: theme.id }); },
        },
          h("span", { className: "box" },
            h("i", { style: { top: "11px", width: "52px" } }),
            h("i", { style: { top: "21px", width: "40px" } }),
            h("i", { style: { top: "31px", width: "46px" } }),
            h("span", { className: "tick" }, "\u2713")),
          h("span", null, t(theme.label)));
      }));

      var ACCENT_PRESETS = ["#3b6cf6", "#7c5cf6", "#0fa98a", "#e8890c", "#e0546e", "#8fa3bf", "#a8b5a2", "#c9a7a0", "#b9a6c9", "#6366f1"];
      var accentHsv = stateAccent[0];
      var accentHex = hsvToHex(accentHsv.h, accentHsv.s, accentHsv.v);
      var pushRecent = function (hex) {
        if (!hex) return;
        var list = stateRecent[0];
        if (list[0] === hex) return;
        var next = [hex].concat(list.filter(function (c) { return c !== hex; })).slice(0, 5);
        try { localStorage.setItem("dsh-file-explorer:accent-recent", JSON.stringify(next)); } catch (error) {}
        stateRecent[1](next);
      };
      var applyAccent = function (h, sat, val) {
        var hex = hsvToHex(h, sat, val);
        prefChange({ accent: hex });
        pushRecent(hex);
      };
      var setAccentHsv = function (h, sat, val, draft) {
        stateAccent[1]({ open: true, up: accentHsv.up, anchor: accentHsv.anchor, h: h, s: sat, v: val, draft: draft === undefined ? "" : draft });
      };
      var closeAccent = function () {
        stateAccent[1]({ open: false, up: accentHsv.up, anchor: accentHsv.anchor, h: accentHsv.h, s: accentHsv.s, v: accentHsv.v, draft: "" });
      };

      var popW = 236, popH = 208;
      var anchor = accentHsv.anchor;
      var popStyle = anchor ? {
        position: "fixed",
        left: Math.max(8, Math.min(anchor.right - popW, (window.innerWidth || 1200) - popW - 8)) + "px",
        top: Math.max(8, ((window.innerHeight || 900) - anchor.bottom < popH + 20 ? anchor.top - popH - 10 : anchor.bottom + 10)) + "px",
        right: "auto", bottom: "auto", zIndex: 400,
      } : { position: "fixed", right: "24px", bottom: "24px", zIndex: 400 };

      var popNode = accentHsv.open ? h("div", {
        className: "dfx-accent-pop dfx-accent-pop--compact",
        style: popStyle,
        onMouseDown: function (event) { event.stopPropagation(); },
      },
        h("div", {
          className: "dfx-accent-sv",
          style: { background: "linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #fff, hsl(" + accentHsv.h + ", 100%, 50%))" },
          onPointerDown: function (event) {
            var el = event.currentTarget;
            if (el.setPointerCapture) el.setPointerCapture(event.pointerId);
            var rect = el.getBoundingClientRect();
            setAccentHsv(accentHsv.h, Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)), "");
          },
          onPointerMove: function (event) {
            if (!event.buttons) return;
            var rect = event.currentTarget.getBoundingClientRect();
            setAccentHsv(accentHsv.h, Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)), "");
          },
          onPointerUp: function (event) {
            var rect = event.currentTarget.getBoundingClientRect();
            applyAccent(accentHsv.h, Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)));
          },
        },
          h("span", { className: "dfx-accent-sv-dot", style: { left: (accentHsv.s * 100) + "%", top: ((1 - accentHsv.v) * 100) + "%", background: accentHex } })),
        h("div", { className: "dfx-accent-hue" },
          h("input", {
            type: "range", min: "0", max: "360", step: "1", value: String(accentHsv.h), "aria-label": t("色相"),
            onInput: function (event) {
              var hh = Number(event.target.value);
              setAccentHsv(hh, accentHsv.s, accentHsv.v, "");
              applyAccent(hh, accentHsv.s, accentHsv.v);
            },
          })),
        h("div", { className: "dfx-accent-foot" },
          h("span", { className: "dfx-accent-preview", style: { background: accentHex } }),
          h("input", {
            className: "dfx-accent-hex", value: accentHsv.draft || accentHex, spellCheck: false, "aria-label": t("十六进制颜色"),
            onChange: function (event) {
              var raw = event.target.value;
              var parsed = hexToHsv(raw);
              if (parsed) {
                stateAccent[1]({ open: true, up: accentHsv.up, anchor: accentHsv.anchor, h: parsed.h, s: parsed.s, v: parsed.v, draft: raw });
                applyAccent(parsed.h, parsed.s, parsed.v);
              } else {
                stateAccent[1]({ open: true, up: accentHsv.up, anchor: accentHsv.anchor, h: accentHsv.h, s: accentHsv.s, v: accentHsv.v, draft: raw });
              }
            },
          }),
          h("button", { type: "button", className: "dfx-accent-done", onClick: closeAccent }, t("完成"))),
        stateRecent[0].length ? h("div", { className: "dfx-accent-recent" },
          h("span", { className: "dfx-accent-recent-label" }, t("最近")),
          stateRecent[0].map(function (color) {
            return h("button", {
              key: color, type: "button", className: "dfx-accent-recent-dot",
              style: { background: color }, title: color, "aria-label": color,
              onClick: function () { prefChange({ accent: color }); pushRecent(color); },
            });
          })) : null)
        : null;
      var popover = popNode && ReactDOM && ReactDOM.createPortal ? ReactDOM.createPortal(popNode, document.body) : popNode;

      useEffect(function () {
        if (!accentHsv.open) return;
        var onDown = function (event) {
          var target = event.target;
          if (target && target.closest && (target.closest(".dfx-accent-picker") || target.closest(".dfx-accent-pop"))) return;
          closeAccent();
        };
        document.addEventListener("mousedown", onDown, true);
        return function () { document.removeEventListener("mousedown", onDown, true); };
      }, [accentHsv.open]);

      var accentCtl = h("div", { className: "dfx-set-inline dfx-accent" },
        h("button", {
          type: "button", className: "dfx-set-chip" + (prefs.accent ? "" : " is-on"),
          onClick: function () { prefChange({ accent: "" }); },
        }, t("默认")),
        h("div", { className: "dfx-accent-quick", role: "group", "aria-label": t("常用颜色") },
          ACCENT_PRESETS.map(function (color) {
            var on = prefs.accent && prefs.accent.toLowerCase() === color;
            return h("button", {
              key: color, type: "button",
              className: "dfx-accent-dot dfx-accent-quick-dot" + (on ? " is-on" : ""),
              style: { background: color }, title: color, "aria-label": color,
              onClick: function () { prefChange({ accent: color }); pushRecent(color); },
            });
          })),
        h("div", { className: "dfx-accent-picker" },
          h("button", {
            type: "button", className: "dfx-accent-dot dfx-accent-dot--trigger" + (accentHsv.open ? " is-on" : ""),
            title: t("自定义颜色"), "aria-label": t("自定义颜色"),
            style: prefs.accent ? { background: prefs.accent } : undefined,
            onClick: function (event) {
              if (accentHsv.open) { closeAccent(); return; }
              var base = hexToHsv(prefs.accent) || { h: accentHsv.h, s: accentHsv.s, v: accentHsv.v };
              var rect = event.currentTarget.getBoundingClientRect();
              stateAccent[1]({ open: true, up: rect.top > 340, anchor: { top: rect.top, bottom: rect.bottom, right: rect.right }, h: base.h, s: base.s, v: base.v, draft: "" });
            },
          }),
          popover));

      var widthCtl = h("span", { className: "dfx-set-inline" },
        h("input", {
          type: "range", className: "dfx-set-range", min: String(SIDEBAR_MIN), max: String(SIDEBAR_MAX), step: "4",
          value: String(props.sideWidth || SIDEBAR), "aria-label": t("侧栏宽度"),
          onChange: function (event) { touch(); if (props.onSideWidth) props.onSideWidth(Number(event.target.value)); },
        }),
        h("span", { className: "dfx-set-num" }, h("b", null, String(props.sideWidth || SIDEBAR) + "px")));

      var placesCtl = h("div", { className: "dfx-set-inline" }, (props.places || []).map(function (place) {
        var hidden = (prefs.placesHide || []).indexOf(place.id) !== -1;
        return h("button", {
          key: place.id,
          type: "button",
          className: "dfx-set-chip" + (hidden ? "" : " is-on"),
          "aria-pressed": hidden ? "false" : "true",
          onClick: function () {
            var list = (prefs.placesHide || []).filter(function (id) { return id !== place.id; });
            if (!hidden) list = list.concat([place.id]);
            prefChange({ placesHide: list });
          },
        }, place.label);
      }));

      var fontCtl = h("span", { className: "dfx-set-num" },
        h("input", {
          type: "number", min: "10", max: "20", step: "1", value: String(prefs.terminalFont), "aria-label": t("终端字号"),
          onChange: function (event) {
            var value = Number(event.target.value);
            if (!isFinite(value)) return;
            prefChange({ terminalFont: Math.min(20, Math.max(10, value)) });
          },
        }));

      var TERM_SIZE_CHOICES = [11, 12, 13, 14, 15].map(function (n) { return { id: n, label: String(n) }; });
      var TERM_LINE_CHOICES = [{ id: "compact", label: t("紧凑") }, { id: "standard", label: t("标准") }, { id: "loose", label: t("宽松") }];
      var TERM_CURSOR_CHOICES = [{ id: "block", label: t("方块") }, { id: "bar", label: t("竖线") }, { id: "underline", label: t("下划线") }];
      var termTextOpen = stateTermText[0];
      var setTermTextOpen = stateTermText[1];
      var termTextCurrent = TERM_TEXT_MAP[prefs.termTextTheme] || TERM_TEXT_MAP.auto;
      var termSwatchGrid = function (preset, cls) {
        var slots = preset.ansi || (pageIsDark(prefs) ? TERM_BASE.dark.ansi : TERM_BASE.light.ansi);
        return h("span", { className: cls }, slots.map(function (color, index) {
          return h("i", { key: index, style: { background: color } });
        }));
      };
      var termTextCtl = h("span", { className: "dfx-term-text-ctl" },
        h("button", {
          type: "button", className: "dfx-term-text-trigger", "aria-haspopup": "listbox", "aria-expanded": termTextOpen.open ? "true" : "false",
          onClick: function (event) {
            var box = event.currentTarget.getBoundingClientRect();
            setTermTextOpen(termTextOpen.open ? { open: false, anchor: null } : { open: true, anchor: { top: box.top, bottom: box.bottom, right: box.right } });
          },
        },
          termSwatchGrid(termTextCurrent, "dfx-term-text-mini"),
          h("span", { className: "nm" }, termTextCurrent.id === "auto" ? t("跟随主题") : termTextCurrent.name + " · " + termTextCurrent.en),
          h("span", { className: "caret" }, "▾")),
        termTextOpen.open && termTextOpen.anchor ? portalToBody(h("div", { key: "term-text-portal" }, [
          h("div", {
            key: "backdrop", className: "dfx-term-text-backdrop",
            onPointerDown: function () { setTermTextOpen({ open: false, anchor: null }); },
          }),
          h("div", {
            key: "pop", className: "dfx-term-text-pop" + (glassOn(prefs) ? " dfx-term-text-pop--glass" : ""),
            role: "listbox", "aria-label": t("文字配色"),
            style: (function () {
              var raw = termTextOpen.anchor;
              var height = 392;
              var top = raw.bottom + 8;
              if (top + height > window.innerHeight - 12) top = Math.max(12, raw.top - height - 8);
              return { position: "fixed", top: top + "px", left: Math.max(8, raw.right - 330) + "px", width: "330px" };
            })(),
            onPointerDown: function (event) { event.stopPropagation(); },
          },
            TERM_TEXT_THEMES.map(function (preset, index) {
              var on = termTextCurrent.id === preset.id;
              return h("button", {
                key: preset.id, type: "button", role: "option",
                className: "dfx-term-text-item" + (on ? " is-on" : ""),
                "aria-selected": on ? "true" : "false",
                onClick: function () { prefChange({ termTextTheme: preset.id }); setTermTextOpen({ open: false, anchor: null }); },
              },
                termSwatchGrid(preset, "dfx-term-text-grid"),
                h("span", { className: "idx" }, ("0" + (index + 1)).slice(-2)),
                h("span", { className: "txt" }, h("b", null, preset.en), h("small", null, preset.name)));
            }))
        ])) : null);

      var FONT_STYLE_CHOICES = [
        { id: "auto", label: t("默认") },
        { id: "ink", label: t("墨蓝") },
        { id: "mono", label: t("纯墨") },
        { id: "warm", label: t("暖灰") },
        { id: "sea", label: t("海盐青") },
        { id: "plum", label: t("藕荷紫") },
      ];
      var fontStyleCtl = segCtl(FONT_STYLE_CHOICES, fontStyleOf(prefs.fontStyle), function (next) { prefChange({ fontStyle: next, fontStyleUser: true }); }, t("文字风格"));

      var THEME_STYLE_CHOICES = [
        { id: "default", label: t("默认") },
        { id: "glass", label: t("玻璃") },
      ];

      var GLASS_WALL_CHOICES = [
        { id: "warm", label: t("暖阳") },
        { id: "night", label: t("暗夜") },
        { id: "still", label: t("静光") },
      ];

      var glassWindowCapable = CLIENT_SURFACE === "desktop" && /darwin|mac/i.test(String((DEVICE_PROFILE && DEVICE_PROFILE.platform) || (typeof navigator !== "undefined" && navigator.platform) || ""));
      var glassTransparency = Number(prefs.glassTransparency);
      if (!isFinite(glassTransparency)) glassTransparency = 50;
      glassTransparency = Math.max(0, Math.min(100, glassTransparency));
      var glassTransparencyCtl = h("span", { className: "dfx-set-inline" },
        h("input", {
          type: "range", className: "dfx-set-range", min: "0", max: "100", step: "1",
          value: String(glassTransparency), "aria-label": t("背景透明度"),
          onChange: function (event) { touch(); prefChange({ glassTransparency: Number(event.target.value) }); },
        }),
        h("span", { className: "dfx-set-num" }, h("b", null, String(glassTransparency) + "%")));

      var glassFit = glassImageFitSpec(prefs.glassImageFit);
      var glassFitChoices = GLASS_IMAGE_FITS.map(function (fit) { return { id: fit.id, label: fit.label }; });
      var currentGlassImage = null;
      for (var gi = 0; gi < glassRecent.length; gi += 1) {
        if (glassRecent[gi].id === prefs.glassImageId) { currentGlassImage = glassRecent[gi]; break; }
      }
      var glassImageName = currentGlassImage && currentGlassImage.name ? String(currentGlassImage.name) : (prefs.glassImageId ? t("自定义图片") : t("未设置"));
      var onGlassFile = function (event) {
        var input = event && event.target;
        var file = input && input.files && input.files[0];
        if (input) input.value = "";
        if (!file) return;
        if (file.type && file.type.indexOf("image/") !== 0) { setGlassError(t("请选择图片文件")); return; }
        if (file.size > 40 * 1024 * 1024) { setGlassError(t("图片过大")); return; }
        setGlassError("");
        setGlassBusy(true);
        var fit = glassImageFitSpec(prefs.glassImageFit).id;
        glassImageRemember(file, fit).then(function (result) {
          var row = result && result.row;
          if (!row) throw new Error("no image row");
          return glassImageMaintain(row.id).then(function (rows) {
            replaceGlassRecent(rows);
            prefChange({ glassImageId: row.id, glassImageFit: glassImageFitSpec(row.fit).id });
            setGlassBusy(false);
          });
        }).catch(function () {
          setGlassBusy(false);
          setGlassError(t("背景图片保存失败"));
        });
      };
      var pickGlassImage = function () { if (glassFileRef.current) glassFileRef.current.click(); };
      var clearGlassImage = function () { setGlassError(""); prefChange({ glassImageId: "" }); };
      var chooseGlassFit = function (next) {
        touch();
        prefChange({ glassImageFit: next });
        if (prefs.glassImageId) {
          glassImageSetFit(prefs.glassImageId, next).then(function () { return reloadGlassRecent(); }).catch(function () { /* keep the preference */ });
        }
      };
      var applyGlassRecent = function (row) {
        if (!row) return;
        setGlassError("");
        prefChange({ glassImageId: row.id, glassImageFit: glassImageFitSpec(row.fit).id });
      };
      var glassFitCtl = segCtl(glassFitChoices, glassFit.id, chooseGlassFit, t("图片适配"));
      var glassRecentCtl = glassRecent.length
        ? h("div", { className: "dfx-glass-recents" }, glassRecent.map(function (row) {
          var fit = glassImageFitSpec(row.fit);
          var name = row.name || t("自定义图片");
          return h("button", {
            key: row.id, type: "button",
            className: "dfx-glass-recent" + (prefs.glassImageId === row.id ? " is-on" : ""),
            title: name + " · " + t(fit.label),
            "aria-label": name + " · " + t(fit.label),
            "aria-pressed": prefs.glassImageId === row.id ? "true" : "false",
            onClick: function () { applyGlassRecent(row); },
          }, h("img", { src: row.url, alt: "" }), h("span", null, t(fit.label)));
        }))
        : h("span", { className: "dfx-glass-image-name" }, t("选择图片后会出现在这里"));
      var toggleGlassPicker = function (event) {
        if (glassPicker.open) { setGlassPicker({ open: false, anchor: null }); return; }
        var rect = event.currentTarget.getBoundingClientRect();
        setGlassPicker({ open: true, anchor: { top: rect.top, bottom: rect.bottom, right: rect.right } });
      };
      var glassImageCtl = h("div", { className: "dfx-glass-picker" },
        h("input", { ref: glassFileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: onGlassFile }),
        h("button", {
          type: "button", className: "dfx-glass-picker-trigger" + (glassOn(prefs) ? " dfx-glass-picker-trigger--glass" : ""),
          "aria-haspopup": "dialog", "aria-expanded": glassPicker.open ? "true" : "false",
          onClick: toggleGlassPicker,
        },
          h("span", { className: "dfx-glass-picker-thumb" }, currentGlassImage && currentGlassImage.url ? h("img", { src: currentGlassImage.url, alt: "" }) : glyph("picture", 16)),
          h("span", { className: "dfx-glass-picker-copy" },
            h("b", null, prefs.glassImageId ? glassImageName : t("选择背景图片")),
            h("small", null, prefs.glassImageId ? t(glassFit.label) : t("未设置"))),
          h("span", { className: "dfx-glass-picker-chev" }, "▾")));
      var glassPickerNode = null;
      if (glassPicker.open && glassPicker.anchor) {
        var pickerAnchor = glassPicker.anchor;
        var pickerWidth = Math.min(390, window.innerWidth - 16);
        var pickerLeft = Math.max(8, Math.min(window.innerWidth - pickerWidth - 8, pickerAnchor.right - pickerWidth));
        var pickerStyle = { position: "fixed", left: pickerLeft + "px", width: pickerWidth + "px", maxHeight: "calc(100vh - 24px)" };
        // Prefer below the trigger; when there is no room, anchor its bottom
        // edge 8px above the trigger instead of using an arbitrary top.
        if (pickerAnchor.bottom + 320 < window.innerHeight - 12) pickerStyle.top = (pickerAnchor.bottom + 8) + "px";
        else pickerStyle.bottom = (window.innerHeight - pickerAnchor.top + 8) + "px";
        glassPickerNode = portalToBody(h("div", { key: "glass-picker-portal" },
          h("div", { className: "dfx-glass-picker-backdrop", onMouseDown: function () { setGlassPicker({ open: false, anchor: null }); } }),
          h("div", {
            className: "dfx-glass-picker-pop" + (glassOn(prefs) ? " dfx-glass-picker-pop--glass" : ""),
            role: "dialog", "aria-label": t("背景图片"),
            style: Object.assign({}, pickerStyle, prefs.accent ? { "--dfx-brand": prefs.accent } : {}),
            onMouseDown: function (event) { event.stopPropagation(); },
          },
            h("div", { className: "dfx-glass-picker-head" },
              h("b", null, t("背景图片")),
              h("button", { type: "button", className: "dfx-glass-picker-close", "aria-label": t("关闭"), onClick: function () { setGlassPicker({ open: false, anchor: null }); } }, glyph("close", 13))),
            h("div", { className: "dfx-glass-picker-actions" },
              h("span", { className: "dfx-glass-image-name", title: glassImageName }, glassImageName),
              h("button", { type: "button", className: "dfx-set-chip", disabled: glassBusy, onClick: pickGlassImage }, glassBusy ? t("读取中…") : (prefs.glassImageId ? t("更换图片") : t("选择图片"))),
              prefs.glassImageId ? h("button", { type: "button", className: "dfx-set-chip", onClick: clearGlassImage }, t("清除")) : null),
            h("div", { className: "dfx-glass-picker-label" }, t("图片适配")),
            glassFitCtl,
            h("div", { className: "dfx-glass-picker-label" }, t("近期背景")),
            glassRecentCtl,
            glassError ? h("span", { className: "dfx-glass-image-error", role: "status" }, glassError) : null)));
      }

      var themeStyle = themeStyleOf(prefs.themeStyle);
      var themeStyleInfo = THEME_STYLE_DEFS[themeStyle];
      useEffect(function () {
        if (themeStyle !== "glass" && glassPicker.open) setGlassPicker({ open: false, anchor: null });
      }, [themeStyle, glassPicker.open]);
      var accessModeControl = h("div", { className: "dfx-access-control" },
        h("div", { className: "dfx-seg", role: "group", "aria-label": t("文件访问范围") },
          [{ id: "default", label: "默认" }, { id: "enhanced", label: "增强" }].map(function (item) {
            return h("button", {
              key: item.id, type: "button",
              disabled: accessSaving,
              "aria-pressed": prefs.accessMode === item.id ? "true" : "false",
              onClick: function () { pickAccessMode(item.id); },
            }, t(item.label));
          })),
        accessError ? h("span", { className: "dfx-access-error", role: "alert" }, accessError) : null);
      var sections = [
        {
          id: "theme", tab: "theme", icon: "sun", title: t("外观"), hint: t("改动会立即生效"),
          rows: [
            { id: "themeMode", icon: "sun", label: t("外观模式"), hint: t("跟随 DSH 自动切换深浅色"), ctl: modeCtl },
            { id: "accent", icon: "drop", label: t("强调色"), hint: t("选中态、焦点框与链接颜色"), ctl: accentCtl },
            { id: "fontStyle", icon: "text", label: t("文字风格"), hint: t("只改文字颜色，不改字体；普通模式和玻璃模式同时生效"), ctl: fontStyleCtl },
            { id: "themeStyle", icon: "squares", label: t("主题风格"), hint: t("整体视觉风格；玻璃设置仅在玻璃主题下生效"), ctl: segCtl(THEME_STYLE_CHOICES, themeStyleOf(prefs.themeStyle), function (next) { prefChange({ themeStyle: next }); }, t("主题风格")) },
          ].concat(themeStyleInfo.glassSettings ? [
            { id: "glassWall", icon: "gradient", label: t("玻璃背景"), hint: t("仅玻璃主题显示；与背景图片二选一"), ctl: segCtl(GLASS_WALL_CHOICES, prefs.glassImageId ? "" : prefs.glassWall, function (next) { prefChange({ glassWall: next, glassImageId: "" }); }, t("玻璃背景")) },
            { id: "glassImage", icon: "picture", label: t("背景图片"), hint: t("与玻璃背景二选一；点击选择图片、适配方式和近期背景"), ctl: glassImageCtl },
          ].concat(glassWindowCapable ? [{
            id: "glassTransparency", icon: "sliders", label: t("背景透明度"), hint: t("调高后更透出桌面；仅玻璃主题生效（静光、暗夜背景固定为满底图）"),
            ctl: glassTransparencyCtl,
          }] : []) : []),
        },
        {
          id: "order", tab: "order", icon: "viewGrouped", title: t("显示与布局"),
          rows: [
            { id: "view", icon: "viewGrid", label: t("显示方式"), hint: t("打开文件夹时用哪种视图"), ctl: segCtl(VIEW_CHOICES, props.view, props.onView, t("显示方式")) },
            { id: "group", icon: "viewGrouped", label: t("分组外观"), hint: t("分类视图下每组的样子"), ctl: segCtl(GROUP_CHOICES, props.groupStyle, props.onGroupStyle, t("分组外观")) },
            { id: "hidden", icon: "hidden", label: t("显示隐藏文件"), hint: t("以点开头的条目"), ctl: switchCtl(props.showHidden, props.onHidden, t("显示隐藏文件")) },
            { id: "hideExtensions", icon: "file", label: t("隐藏扩展名"), hint: t("文件名后不显示 .md / .xlsx 等后缀"), ctl: switchCtl(prefs.hideExtensions === true, function (next) { prefChange({ hideExtensions: next }); }, t("隐藏扩展名")) },
          ],
        },
        {
          id: "side", tab: "side", icon: "pane", title: t("侧栏与预览"),
          rows: [
            { id: "sideOpen", icon: "sidebar", label: t("显示侧栏"), hint: t("关闭后左侧快捷栏与常用位置一起隐藏"), ctl: switchCtl(props.sideOpen !== false, function (next) { if (props.onSideOpen) props.onSideOpen(next); }, t("显示侧栏")) },
            { id: "sideWidth", icon: "pane", label: t("侧栏宽度"), hint: t("也可以直接拖动侧栏右边缘"), ctl: widthCtl },
            { id: "places", icon: "viewGrouped", label: t("常用位置"), hint: t("侧栏「常用」里显示哪些目录"), ctl: placesCtl },
            { id: "pointPreview", icon: "eye", label: t("点选即预览"), hint: t("关闭后需要双击才打开右侧面板"), ctl: switchCtl(prefs.pointPreview, function (next) { prefChange({ pointPreview: next }); }, t("点选即预览")) },
          ],
        },
        {
          id: "search", tab: "search", icon: "branch", title: t("搜索与Git"),
          rows: [
            {
              id: "searchScope", icon: "search", label: t("默认搜索范围"), hint: t("打开搜索时默认查当前文件夹还是子文件夹"),
              ctl: segCtl([
                { id: "current", label: t("当前文件夹") },
                { id: "deep", label: t("包含子文件夹") },
              ], prefs.searchScope, function (next) { prefChange({ searchScope: next }); }, t("默认搜索范围")),
            },
            {
              id: "searchContent", icon: "file", label: t("默认搜索内容"), hint: t("文件名更快；文件内容会读取文件正文"),
              ctl: segCtl([
                { id: "name", label: t("文件名") },
                { id: "content", label: t("文件内容") },
              ], prefs.searchContent, function (next) { prefChange({ searchContent: next }); }, t("默认搜索内容")),
            },
            { id: "rememberSearchFilters", icon: "refresh", label: t("记住上次筛选"), hint: t("记住范围、类型和大小，不包括关键词"), ctl: switchCtl(prefs.rememberSearchFilters === true, function (next) { prefChange({ rememberSearchFilters: next }); }, t("记住上次筛选")) },
            { id: "gitBadge", icon: "branch", label: t("Git 变更标记"), hint: t("文件名旁显示 M / A / R / U / ! 角标"), ctl: switchCtl(prefs.gitBadge, function (next) { prefChange({ gitBadge: next }); }, t("Git 变更标记")) },
            { id: "gitDirCounts", icon: "folder", label: t("目录变更数量"), hint: t("文件夹角标显示内部改动数"), ctl: switchCtl(prefs.gitDirCounts !== false, function (next) { prefChange({ gitDirCounts: next }); }, t("目录变更数量")) },
            { id: "gitBranch", icon: "branch", label: t("状态栏显示分支"), hint: t("底部显示当前 Git 分支"), ctl: switchCtl(prefs.gitBranch !== false, function (next) { prefChange({ gitBranch: next }); }, t("状态栏显示分支")) },
            { id: "gitUntracked", icon: "tag", label: t("显示未跟踪标记"), hint: t("控制未跟踪文件的 U 角标"), ctl: switchCtl(prefs.gitUntracked !== false, function (next) { prefChange({ gitUntracked: next }); }, t("显示未跟踪标记")) },
          ],
        },
        {
          id: "keys", tab: "keys", icon: "keys", title: t("快捷键"), custom: true,
          rows: [],
        },
        {
          id: "term", tab: "term", icon: "terminal", title: t("终端"),
          rows: [
            { id: "termTextTheme", icon: "palette", label: t("文字配色"), hint: t("只改文字颜色，背景跟随插件主题"), ctl: termTextCtl },
            { id: "terminalFont", icon: "text", label: t("终端字号"), hint: t("立即生效"), ctl: segCtl(TERM_SIZE_CHOICES, termFontSize(prefs.terminalFont), function (next) { prefChange({ terminalFont: next }); }, t("终端字号")) },
            { id: "termLineHeight", icon: "lineHeight", label: t("行高"), hint: t("行与行之间的呼吸感"), ctl: segCtl(TERM_LINE_CHOICES, prefs.termLineHeight, function (next) { prefChange({ termLineHeight: next }); }, t("行高")) },
            { id: "termTabs", icon: "tabs", label: t("标签栏"), hint: t("显示多个终端标签"), ctl: switchCtl(prefs.termTabs !== false, function (next) { prefChange({ termTabs: next }); }, t("标签栏")) },
            { id: "termCursor", icon: "cursor", label: t("光标样式"), hint: t("方块 / 竖线 / 下划线"), ctl: segCtl(TERM_CURSOR_CHOICES, prefs.termCursor, function (next) { prefChange({ termCursor: next }); }, t("光标样式")) },
            { id: "termCopyOnSelect", icon: "copy", label: t("选中即复制"), hint: t("选中文字后自动写入剪贴板"), ctl: switchCtl(prefs.termCopyOnSelect === true, function (next) { prefChange({ termCopyOnSelect: next }); }, t("选中即复制")) },
          ],
        },
        {
          id: "startup", tab: "startup", icon: "sliders", title: t("启动行为"),
          rows: [
            {
              id: "startLoc", icon: "home", label: t("打开位置"), hint: t("打开面板时进入"),
              ctl: segCtl(START_LOCATIONS, prefs.startLocation || "home", function (next) { prefChange({ startLocation: next }); }, t("打开位置")),
            },
            { id: "restoreView", icon: "viewGrid", label: t("恢复上次视图"), hint: t("沿用图标与排序"), ctl: switchCtl(prefs.restoreView !== false, function (next) { prefChange({ restoreView: next }); }, t("恢复上次视图")) },
            { id: "startSide", icon: "sidebar", label: t("打开左侧面板"), hint: t("启动时显示快捷栏与常用位置"), ctl: switchCtl(prefs.startSideOpen !== false, function (next) { prefChange({ startSideOpen: next }); }, t("打开左侧面板")) },
            { id: "startPane", icon: "pane", label: t("打开右侧面板"), hint: t("启动时显示文件预览与属性"), ctl: switchCtl(prefs.startPaneOpen === true, function (next) { prefChange({ startPaneOpen: next }); }, t("打开右侧面板")) },
            { id: "autoOpen", icon: "folder", label: t("启动时打开文件管理器"), hint: t("DSH 启动时直接进入文件管理器"), ctl: switchCtl(prefs.autoOpen === true, function (next) { prefChange({ autoOpen: next }); }, t("启动时打开文件管理器")) },
          ],
        },
        {
          id: "accessScope", tab: "startup", icon: "shield", title: t("插件启动设置"),
          hint: t("切换后立即生效"),
          rows: [
            {
              id: "accessMode", icon: "shield", label: t("文件访问范围"),
              hint: prefs.accessMode === "enhanced" ? t("系统允许访问的全部目录") : t("主目录（$HOME）+ DSH 工作区"),
              ctl: accessModeControl,
            },
          ],
        },
        {
          id: "lang", tab: "lang", icon: "tag", title: t("语言与动画"),
          rows: [
            { id: "lang", icon: "tag", label: t("界面语言"), hint: t("跟随系统语言或手动指定"), ctl: segCtl(LANG_CHOICES, props.langPref, props.onLang, t("界面语言")) },
            {
              id: "anim", icon: "refresh", label: t("切换动画"), hint: t("切换文件夹或文件窗口时"),
              ctl: h("div", { className: "dfx-set-inline" },
                switchCtl(anim.enabled, function (next) { props.onAnim({ enabled: next, effect: anim.effect }); }, t("切换动画")),
                segCtl(EFFECT_CHOICES, anim.effect, function (next) { props.onAnim({ enabled: true, effect: next }); }, t("动画效果"))),
            },
          ],
        },
      ];

      var SHORTCUT_GROUPS = [
        {
          id: "files", label: t("文件"), glyph: "scFiles", tint: "rgba(59, 108, 246, .10)", fg: "#3b6cf6",
          items: [
            { label: t("复制"), keys: ["meta", "C"] },
            { label: t("剪切"), keys: ["meta", "X"] },
            { label: t("粘贴"), keys: ["meta", "V"] },
            { label: t("重命名"), keys: ["F2"] },
            { label: t("删除"), keys: ["Delete"] },
            { label: t("快速预览"), keys: ["Space"] },
          ],
        },
        {
          id: "nav", label: t("导航"), glyph: "scNav", tint: "rgba(124, 92, 246, .10)", fg: "#7c5cf6",
          items: [
            { label: t("打开选中项"), keys: ["Enter"] },
            { label: t("返回上一级"), keys: ["Backspace"] },
            { label: t("上下移动"), keys: ["↑", "↓"] },
            { label: t("地址栏"), keys: ["meta", "L"] },
            { label: t("关闭弹层 / 预览"), keys: ["Esc"] },
          ],
        },
        {
          id: "views", label: t("视图"), glyph: "scViews", tint: "rgba(15, 169, 138, .10)", fg: "#0fa98a",
          items: [
            { label: t("列表视图"), keys: ["meta", "1"] },
            { label: t("分类视图"), keys: ["meta", "2"] },
            { label: t("图标视图"), keys: ["meta", "3"] },
          ],
        },
        {
          id: "edit", label: t("编辑"), glyph: "scEdit", tint: "rgba(232, 137, 12, .12)", fg: "#e8890c",
          items: [
            { label: t("保存"), keys: ["meta", "S"] },
            { label: t("撤销"), keys: ["meta", "Z"] },
            { label: t("全选"), keys: ["meta", "A"] },
          ],
        },
      ];

      var shortcutCards = function () {
        var keyCap = function (token, index) {
          return h("kbd", { key: "k" + index, className: "dfx-sc-kbd" }, token === "meta" ? (IS_MAC ? "⌘" : "Ctrl") : token);
        };
        return h("div", { className: "dfx-sc" },
          SHORTCUT_GROUPS.map(function (group) {
            return h("div", { key: group.id, className: "dfx-sc-card" },
              h("div", { className: "dfx-sc-head", style: { background: group.tint } },
                h("span", { className: "dfx-sc-ic", style: { color: group.fg } }, navGlyph(group.glyph, 14)),
                h("b", { style: { color: group.fg } }, group.label)),
              h("div", { className: "dfx-sc-body" },
                group.items.map(function (item) {
                  return h("div", { key: item.label, className: "dfx-sc-row" },
                    h("span", { className: "n" }, item.label),
                    h("span", { className: "k" }, item.keys.map(keyCap)));
                })));
          }));
      };

      var NAV = [
        { group: t("通用"), items: [{ id: "startup", label: t("启动与恢复"), icon: "sliders" }, { id: "lang", label: t("语言与动画"), icon: "tag" }] },
        { group: t("外观"), items: [{ id: "theme", label: t("主题"), icon: "refresh" }, { id: "order", label: t("显示与布局"), icon: "viewGrouped" }, { id: "side", label: t("侧栏与预览"), icon: "pane" }] },
        { group: t("浏览"), items: [{ id: "search", label: t("搜索与Git"), icon: "branch" }] },
        { group: t("工具"), items: [{ id: "term", label: t("终端"), icon: "terminal" }, { id: "keys", label: t("快捷键"), icon: "keys" }] },
        { group: t("关于"), items: [
          { id: "updates", label: t("版本更新"), icon: "refresh" },
          { id: "about", label: t("关于"), icon: "info" },
        ] },
      ];
      var NAV_ITEMS = [];
      NAV.forEach(function (group) { group.items.forEach(function (item) { NAV_ITEMS.push(item); }); });
      var currentItem = NAV_ITEMS.filter(function (item) { return item.id === tab; })[0] || NAV_ITEMS[0];

      var needle = query.trim().toLowerCase();
      var shown = sections.filter(function (section) {
        if (!needle) return section.tab === tab;
        if (section.title.toLowerCase().indexOf(needle) !== -1) return true;
        if (section.custom) return section.title.toLowerCase().indexOf(needle) !== -1;
        return section.rows.some(function (row) {
          return (row.label + " " + (row.hint || "")).toLowerCase().indexOf(needle) !== -1;
        });
      });

      var renderRow = function (row) {
        return h("div", { key: row.id, className: "dfx-set-row", "data-set-row": row.id },
          h("span", { className: "ic" }, glyph(row.icon, 13)),
          h("span", { className: "lb" }, h("b", null, row.label), row.hint ? h("small", null, row.hint) : null),
          h("span", { className: "ctl" }, row.ctl));
      };

      var renderSection = function (section) {
        if (section.custom) {
          var hideCustomHeading = !needle && section.title === currentItem.label;
          return h("div", { key: section.id, className: "dfx-set-block" + (hideCustomHeading ? " dfx-set-block--headingless" : "") },
            hideCustomHeading ? null : h("div", { className: "dfx-set-sect dfx-set-sect--custom" },
              h("span", { className: "ic" }, navGlyph("keys", 13)),
              h("b", null, section.title)),
            shortcutCards(),
            h("div", { className: "dfx-sc-note" },
              h("span", { className: "bulb", "aria-hidden": "true" }, "💡"),
              h("span", null, t("当前为只读展示，暂不支持修改与冲突检测，敬请期待！"))));
        }
        var isClosed = !!closed[section.id];
        var rows = needle ? section.rows.filter(function (row) {
          var haystack = (row.label + " " + (row.hint || "")).toLowerCase();
          return haystack.indexOf(needle) !== -1 || section.title.toLowerCase().indexOf(needle) !== -1;
        }) : section.rows;
        if (rows.length === 0) return null;
        var hideHeading = !needle && section.title === currentItem.label;
        return h("div", { key: section.id, className: "dfx-set-block" + (hideHeading ? " dfx-set-block--headingless" : "") },
          hideHeading ? null : h("div", { className: "dfx-set-sect" },
            h("button", {
              type: "button",
              className: "dfx-set-sect-toggle dfx-tip",
              "aria-expanded": isClosed ? "false" : "true",
              "aria-label": isClosed ? t("展开分组") : t("折叠分组"),
              "data-tip": isClosed ? t("展开分组") : t("折叠分组"),
              onClick: function () {
                setClosed(function (current) {
                  var next = Object.assign({}, current);
                  next[section.id] = !next[section.id];
                  return next;
                });
              },
            }, glyph(section.icon, 12)),
            h("b", null, section.title),
            h("span", { className: "n" }, String(rows.length) + " " + t("项")),
            section.hint ? h("span", { className: "hint" }, section.hint) : null,
            h("span", { className: "chev" }, isClosed ? "\u25B8" : "\u25BE")),
          isClosed
            ? h("div", { className: "dfx-set-card dfx-set-card--closed" },
              h("div", { className: "dfx-set-summary" }, rows.map(function (row) { return row.label; }).join("  ·  ")))
            : h("div", { className: "dfx-set-card" }, rows.map(renderRow)));
      };

      var paneChildren = [];
      if (!needle && tab === "updates") {
        var updatePill = updateInfo
          ? (updateInfo.hasUpdate
            ? h("span", { className: "dfx-upd-pill new" }, t("发现新版本") + " " + updateInfo.latest)
            : h("span", { className: "dfx-upd-pill ok" }, "\u2713 " + t("已是最新")))
          : h("span", { className: "dfx-upd-pill" }, t("未检查"));

        paneChildren.push(h("div", { key: "upOv", className: "dfx-upd-ov" },
          h("span", { className: "ic" }, glyph("refresh", 18)),
          h("div", { style: { minWidth: 0 } },
            h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } },
              h("span", { className: "v" }, meta.version || props.version || "\u2014"),
              updatePill),
            h("div", { className: "m" },
              h("span", null, "npm"),
              h("span", { className: "sep" }),
              h("span", null, t("构建") + " " + (meta.build || "\u2014")),
              h("span", { className: "sep" }),
              h("span", null, "DSH " + (meta.dshVersion ? "v" + meta.dshVersion : "—")),
              h("span", { className: "sep" }),
              h("span", null, updateInfo ? t("已检查") : t("尚未检查更新")))),
          h("span", { style: { flex: "1 1 auto" } }),
          h("div", { style: { display: "flex", gap: "7px", alignItems: "center" } },
            repoReleases ? h("button", { type: "button", className: "dfx-set-chip", onClick: function () { openUrl(repoReleases); } }, t("查看发布")) : null,
            updateInfo && updateInfo.hasUpdate
              ? h("button", {
                type: "button", className: "dfx-btn dfx-btn--primary", disabled: updateBusy,
                onClick: installLatest,
              }, updateBusy ? t("安装中…") : tf("更新到 {version}", { version: updateInfo.latest }))
              : h("button", {
                type: "button", className: "dfx-btn dfx-btn--primary", disabled: updateBusy,
                onClick: function () { runCheck(); },
              }, updateBusy ? t("检查中…") : t("检查更新")))));

        if (updateMsg) {
          paneChildren.push(h("div", { key: "upMsg", className: "dfx-upd-msg" }, updateMsg));
        }

        paneChildren.push(h("div", { key: "upSect1", className: "dfx-upd-sect" },
          glyph("tag", 12), h("span", { className: "t" }, t("本次更新")),
          h("span", { className: "n" }, "v" + (latestEntry ? latestEntry.version : "")),
          h("span", { className: "sp" }),
          repoReleases ? h("button", { type: "button", className: "more", onClick: function () { openUrl(repoReleases); } }, t("完整日志") + " \u203A") : null));
        paneChildren.push(h("div", { key: "upNotes", className: "dfx-upd-card" },
          h("ul", { className: "dfx-upd-notes" }, (latestEntry ? latestEntry.notes : []).map(function (note, index) {
            return h("li", { key: "n" + index },
              note.kind === "fix"
                ? h("span", { className: "nt fix" }, t("修复"))
                : h("span", { className: "nt new" }, t("新增")),
              note.text);
          }))));

        paneChildren.push(h("div", { key: "upSect2", className: "dfx-upd-sect" },
          glyph("refresh", 12), h("span", { className: "t" }, t("版本历史")),
          h("span", { className: "n" }, String(Math.min(3, VERSION_HISTORY.length)) + " " + t("项")),
          h("span", { className: "sp" }),
          repoReleases ? h("button", { type: "button", className: "more", onClick: function () { openUrl(repoReleases); } }, t("全部发布") + " \u203A") : null));
        paneChildren.push(h("div", { key: "upHist", className: "dfx-upd-card dfx-upd-hist2" },
          VERSION_HISTORY.slice(0, 3).map(function (entry) {
            var current = entry.version === (meta.version || "").replace(/^v/, "");
            var open = !!histOpen[entry.version];
            return h("button", {
              key: "h" + entry.version,
              type: "button",
              className: "dfx-upd-row" + (current ? " on" : ""),
              "aria-expanded": open ? "true" : "false",
              onClick: function () { toggleHist(entry.version); },
            },
              h("span", { className: "dot" }),
              h("span", { className: "v" }, "v" + entry.version),
              h("span", { className: "d" }, entry.summary),
              h("span", { className: "tm" }, versionDateLabel(entry.date)));
          })));

        paneChildren.push(h("div", { key: "upSect3", className: "dfx-upd-sect" },
          glyph("sliders", 12), h("span", { className: "t" }, t("自动检查")),
          h("span", { className: "sp" }),
          h("span", { className: "hint" }, t("打开 DSH 后静默检查"))));
        paneChildren.push(h("div", { key: "upAuto", className: "dfx-upd-card" },
          h("div", { className: "dfx-upd-row static" },
            h("span", { className: "lb" }, t("启动时自动检查更新")),
            switchCtl(prefs.autoCheck === true, function (next) {
              prefChange({ autoCheck: next });
              if (next) runCheck();
            }, t("启动时自动检查更新")))));
      }

      if (!needle && tab === "about") {
        var readmeUrl = repoUrl ? String(repoUrl).replace(/\/$/, "") + "#readme" : "";
        paneChildren.push(h("div", { key: "aboutHero", className: "dfx-about-hero" },
          h("span", { className: "ico" }, glyph("info", 24)),
          h("div", { style: { flex: "1 1 auto", minWidth: 0 } },
            h("div", { className: "name" }, t("文件管理器"),
              meta.version || props.version ? h("span", { className: "ver" }, "v" + (meta.version || props.version)) : null),
            h("div", { className: "desc" }, descText || t("DSH 里的文件工作台")),
            h("div", { className: "acts" },
              repoUrl ? h("button", { type: "button", className: "dfx-set-chip", onClick: function () { openUrl(repoUrl); } }, t("仓库")) : null,
              npmUrl ? h("button", { type: "button", className: "dfx-set-chip", onClick: function () { openUrl(npmUrl); } }, "npm") : null,
              repoUrl ? h("button", { type: "button", className: "dfx-set-chip", onClick: function () { openUrl(repoUrl + "/issues"); } }, t("问题反馈")) : null))));

        paneChildren.push(h("div", { key: "aboutStats", className: "dfx-about-stats" },
          h("div", { className: "dfx-about-stat" }, h("div", { className: "k" }, glyph("tag", 11), t("许可证")), h("div", { className: "v" }, meta.license || "Apache-2.0")),
          h("div", { className: "dfx-about-stat" }, h("div", { className: "k" }, glyph("user", 11), t("作者")), h("div", { className: "v" }, authorName || "MaxBill")),
          h("div", { className: "dfx-about-stat" }, h("div", { className: "k" }, glyph("folder", 11), t("包名")), h("div", { className: "v small" }, meta.name || "@maxbill/dsh-file-explorer")),
          h("div", { className: "dfx-about-stat" }, h("div", { className: "k" }, glyph("tag", 11), t("DSH 版本")), h("div", { className: "v" }, meta.dshVersion ? "v" + meta.dshVersion : "—"))));

        var aboutLinks = [];
        if (repoUrl) aboutLinks.push({ key: "repo", icon: "link", label: t("仓库"), value: String(repoUrl).replace(/^https?:\/\//, ""), url: repoUrl, go: t("打开") });
        if (npmUrl) aboutLinks.push({ key: "npm", icon: "link", label: t("主页"), value: String(npmUrl).replace(/^https?:\/\//, ""), url: npmUrl, go: t("打开") });
        if (readmeUrl) aboutLinks.push({ key: "docs", icon: "doc", label: t("文档"), value: "README · " + t("安装、功能与 FAQ"), url: readmeUrl, go: t("查看") });
        if (repoReleases) aboutLinks.push({ key: "releases", icon: "tag", label: t("发布记录"), value: "GitHub Releases" + (meta.version ? " · " + t("最近") + " v" + meta.version : ""), url: repoReleases, go: t("查看") });
        if (repoUrl) aboutLinks.push({ key: "issues", icon: "info", label: t("问题反馈"), value: "GitHub Issues", url: repoUrl + "/issues", go: t("打开") });
        paneChildren.push(h("div", { key: "aboutLinks", className: "dfx-about-links" }, aboutLinks.map(function (item) {
          return h("button", { key: item.key, type: "button", className: "dfx-about-item", onClick: function () { openUrl(item.url); } },
            h("span", { className: "ii" }, glyph(item.icon, 10)),
            h("span", { className: "lbl" }, item.label),
            h("span", { className: "val" }, item.value),
            h("span", { className: "go" }, item.go));
        })));

        paneChildren.push(h("div", { key: "aboutThanks", className: "dfx-about-thanks" }, t("致谢") + "：",
          h("span", null, "DeepSeek Harness"), h("span", null, "xterm.js"), h("span", null, "node-pty")));
      }
      if (!needle && tab === "order") {
        paneChildren.push(h("div", { key: "presethead", className: "dfx-set-sect dfx-set-sect--presets" },
          h("b", null, t("布局预设")),
          h("span", { className: "hint" }, t("一键调整视图、分组、密度与图标大小"))));
        paneChildren.push(h("div", { key: "presets", className: "dfx-set-presets" }, PRESETS.map(function (preset) {
          return h("button", {
            key: preset.id,
            type: "button",
            className: "dfx-set-preset" + (activePreset === preset.id ? " is-on" : ""),
            "aria-pressed": activePreset === preset.id ? "true" : "false",
            onClick: function () { applyPreset(preset); },
          },
            h("span", { className: "mini" },
              h("span", { className: "dots" }, h("span", null), h("span", null), h("span", null)),
              h("i", null), h("i", null), h("i", null)),
            h("span", { className: "tx" }, h("b", null, t(preset.label)), h("small", null, t(preset.hint))),
            h("span", { className: "ck" }, "\u2713"));
        })));
      }
      sections.forEach(function (section) {
        if (shown.indexOf(section) === -1) return;
        var node = renderSection(section);
        if (node) paneChildren.push(node);
      });
      if (needle && shown.length === 0) {
        paneChildren.push(h("div", { key: "empty", className: "dfx-set-empty" },
          glyph("search", 20),
          h("b", null, t("没有找到匹配的设置")),
          h("span", null, t("试试更短的关键词，例如「动画」"))));
      }

      var accessConfirmNode = null;
      if (accessConfirm.open) {
        accessConfirmNode = portalToBody(h("div", {
          key: "access-confirm-portal", className: "dfx-overlay dfx-access-confirm-overlay",
          onMouseDown: function (event) { if (event.target === event.currentTarget) closeAccessConfirm(); },
        },
          h("div", { className: "dfx-dialog dfx-access-confirm", role: "dialog", "aria-modal": "true", "aria-label": t("开启增强访问？") },
            h("div", { className: "dfx-access-confirm-head" },
              h("span", { className: "dfx-access-confirm-ic" }, glyph("shield", 16)),
              h("span", null, t("开启增强访问？"))),
            h("div", { className: "dfx-dialog-message" }, t("文件管理器将可以浏览系统允许访问的所有目录，包括其他盘符、外接盘和网络位置。")),
            h("div", { className: "dfx-access-warning" }, t("仍受系统权限限制，不会绕过密码或权限。读取、写入、移动和删除等操作会直接作用于所选文件。")),
            h("button", {
              type: "button", role: "checkbox", "aria-checked": accessConfirm.ack ? "true" : "false",
              className: "dfx-access-agree" + (accessConfirm.ack ? " is-on" : ""),
              onClick: function () { setAccessConfirm({ open: true, ack: !accessConfirm.ack }); },
            },
              h("span", { className: "dfx-access-checkbox", "aria-hidden": "true" }),
              h("span", null, t("我了解增强访问的范围")),
              h("span", { className: "dfx-access-agree-hint" }, t("勾选后可开启"))),
            h("div", { className: "dfx-dialog-actions" },
              h("button", { type: "button", className: "dfx-btn", onClick: closeAccessConfirm }, t("取消")),
              h("button", { type: "button", className: "dfx-btn dfx-btn--primary", disabled: !accessConfirm.ack, onClick: confirmAccessMode }, t("开启增强访问"))))));
      }

      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onClose(); },
      },
        h("div", { className: "dfx-dialog dfx-set", role: "dialog", "aria-modal": "true", "aria-label": t("设置") },
          h("div", { className: "dfx-set-head" },
            h("span", { className: "dfx-opt-badge" }, glyph("sliders", 17)),
            h("span", { className: "t" }, t("设置")),
            h("span", { className: "tag" }, t("文件管理器")),
            h("button", {
              type: "button", className: "dfx-opt-close dfx-tip dfx-tip--right",
              "aria-label": t("关闭设置"), "data-tip": t("关闭设置"), onClick: props.onClose,
            }, glyph("close", 16))),
          h("div", { className: "dfx-set-body" },
            h("div", { className: "dfx-set-nav" },
              h("label", { className: "dfx-set-find" },
                glyph("search", 13),
                h("input", {
                  type: "search", value: query, placeholder: t("搜索设置"), "aria-label": t("搜索设置"),
                  onChange: function (event) { setQuery(event.target.value); },
                })),
              NAV.map(function (group) {
                return h("div", { key: group.group, className: "dfx-set-navgroup" },
                  h("div", { className: "dfx-set-grp" }, group.group),
                  group.items.map(function (item) {
                    return h("button", {
                      key: item.id, type: "button",
                      className: "dfx-set-navitem" + (tab === item.id ? " is-on" : ""),
                      "aria-current": tab === item.id ? "page" : "false",
                      onClick: function () { setTab(item.id); setQuery(""); },
                    }, navGlyph(item.id, 15), h("span", null, item.label));
                  }));
              })),
            h("div", { className: "dfx-set-pane" },
              h("div", { className: "dfx-set-title" }, needle ? t("搜索设置") : currentItem.label),
              (needle || settingsTabSub(currentItem.id)) ? h("div", { className: "dfx-set-sub" }, needle ? t("包含") + " 「" + query + "」 " + t("的设置") : settingsTabSub(currentItem.id)) : null,
              paneChildren)),
          h("div", { className: "dfx-set-foot" },
            h("span", { className: "dfx-set-save" + (savedAt ? " is-live" : "") }, h("i", null),
              savedAt ? t("已保存") : t("所有更改已自动保存"),
              savedAt ? h("span", null, "· " + t("刚刚")) : null),
            h("span", { className: "sp" }),
            h("button", { type: "button", className: "dfx-btn", onClick: props.onResetAll }, t("恢复默认")),
            h("button", { type: "button", className: "dfx-btn dfx-btn--primary", onClick: props.onClose }, t("完成")))),
        glassPickerNode,
        accessConfirmNode);
    }

    /**
     * Confirmation dialog for destructive actions.
     * @param {object} props - title, message, confirmLabel, danger, busy, onCancel, onConfirm
     * @returns {object} dialog element
     */
    function ConfirmDialog(props) {
      return h("div", {
        className: "dfx-overlay",
        onMouseDown: function (event) { if (event.target === event.currentTarget) props.onCancel(); },
      },
        h("div", { className: "dfx-dialog", role: "dialog", "aria-modal": "true", "aria-label": props.title },
          h("div", { className: "dfx-dialog-title" }, props.title),
          h("div", { className: "dfx-dialog-message" }, props.message),
          h("div", { className: "dfx-dialog-actions" },
            h("button", { type: "button", className: "dfx-btn", onClick: props.onCancel }, t("取消")),
            h("button", {
              type: "button",
              className: "dfx-btn " + (props.danger ? "dfx-btn--danger" : "dfx-btn--primary"),
              disabled: props.busy,
              onClick: props.onConfirm,
            }, props.confirmLabel || t("确定")))));
    }

    /** macOS shows ⌘ accelerators, every other platform shows Ctrl. */
    var IS_MAC = (function () {
      try { return /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || ""); } catch (error) { return true; }
    })();

    /**
     * Platform accelerator label.
     * @param {string} key - key name
     * @returns {string} hint text
     */
    function accel(key) {
      return IS_MAC ? "⌘" + key : "Ctrl+" + key;
    }

    /**
     * The 文件管理器 panel: browse the home tree, filter, preview, and run the
     * context-menu file operations.
     * @returns {object} panel element
     */
    /**
     * Put text into the conversation composer, keeping whatever is already
     * there. Uses the paste channel the editor itself listens to.
     * @param {Element} card - composer card
     * @param {string} text - text to insert
     * @returns {boolean} whether the text was handed to the editor
     */
    function insertComposerText(card, text) {
      if (!card || !text) return false;
      var field = typeof card.querySelector === "function"
        ? card.querySelector('[contenteditable="true"]') || card.querySelector("textarea")
        : null;
      if (!field) return false;
      try { field.focus(); } catch (error) { /* focus is best effort */ }
      if (field.tagName === "TEXTAREA") {
        var at = typeof field.selectionStart === "number" ? field.selectionStart : field.value.length;
        var value = String(field.value || "");
        field.value = value.slice(0, at) + text + value.slice(at);
        field.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      }
      try {
        var transfer = new DataTransfer();
        transfer.setData("text/plain", text);
        field.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: transfer }));
        return true;
      } catch (error) {
        try { return document.execCommand("insertText", false, text); } catch (ignored) { return false; }
      }
    }

    /**
     * Keep only the tail of a path, for a popup hint that never overflows.
     * @param {string} path - absolute path
     * @returns {string} shortened path
     */
    function shortPath(path) {
      if (typeof path !== "string" || path === "") return "";
      var parts = path.split(/[\\/]/).filter(function (part) { return part !== ""; });
      if (parts.length <= 2) return path;
      return "…/" + parts.slice(-2).join("/");
    }

    /**
     * Read the workspace list out of the client workspace service.
     * @param {object|null} service - ctx.workspaces
     * @returns {Array} workspace rows carrying workspaceId, title and path
     */
    function readWorkspaces(service) {
      if (!service || !service.list) return [];
      var store = service.list;
      var snapshot = null;
      try {
        snapshot = typeof store.getSnapshot === "function" ? store.getSnapshot() : store;
      } catch (error) {
        return [];
      }
      var items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : Array.isArray(snapshot) ? snapshot : [];
      return items.filter(function (item) {
        return item && typeof item.path === "string" && typeof item.workspaceId === "string";
      });
    }

    /**
     * Resolve 打开位置 → 工作区 to the DSH workspace owning the current main
     * session. DSH stores that session reference in dsh.sessions.current and
     * each workspace carries its sessionIds. Falls back to the first workspace.
     * @returns {string|null} canonical workspace path, or null when none exists
     */
    function currentWorkspacePath() {
      var workspaces = readWorkspaces(workspacesRef.current);
      if (workspaces.length === 0) return null;
      var current = null;
      try { current = JSON.parse(window.localStorage.getItem("dsh.sessions.current") || "null"); } catch (error) { current = null; }
      var sessionId = current && typeof current.sessionId === "string" ? current.sessionId : "";
      if (sessionId) {
        for (var i = 0; i < workspaces.length; i += 1) {
          var ids = workspaces[i].sessionIds;
          if (Array.isArray(ids) && ids.indexOf(sessionId) !== -1) return workspaces[i].path;
        }
      }
      return workspaces[0].path;
    }

    /**
     * Wait for the conversation composer to mount.
     * @param {number} timeout - milliseconds to wait
     * @returns {Promise<Element|null>} composer card, or null on timeout
     */
    function waitForComposer(timeout) {
      var deadline = Date.now() + timeout;
      var query = typeof document !== "undefined" && typeof document.querySelector === "function"
        ? function () { return document.querySelector("[data-composer-card]"); }
        : function () { return null; };
      var later = typeof setTimeout === "function" ? setTimeout : null;
      return new Promise(function (resolvePromise) {
        function tick() {
          var card = query();
          if (card) { resolvePromise(card); return; }
          if (later === null || Date.now() > deadline) { resolvePromise(null); return; }
          later(tick, 60);
        }
        tick();
      });
    }

    /**
     * Write browser files into the composer's real file input. DSH mounts the
     * input disabled for a moment while a Session/composer becomes ready, so
     * wait for it instead of dispatching into a dead control.
     * @param {Element} card - composer card
     * @param {File[]} files - files to attach
     * @returns {Promise<boolean>} whether a change event was dispatched
     */
    function writeComposerFiles(card, files) {
      return new Promise(function (resolve) {
        var deadline = Date.now() + 5000;
        var attempt = function () {
          var live = card;
          try { live = document.querySelector("[data-composer-card]") || card; } catch (error) { live = card; }
          var picker = live && live.querySelector ? live.querySelector('input[type="file"]') : null;
          if (picker && !picker.disabled) {
            try {
              var transfer = new DataTransfer();
              files.forEach(function (file) { transfer.items.add(file); });
              picker.files = transfer.files;
              picker.dispatchEvent(new Event("change", { bubbles: true }));
              resolve(true);
              return;
            } catch (error) { /* fall through to retry */ }
          }
          if (Date.now() >= deadline) { resolve(false); return; }
          setTimeout(attempt, 100);
        };
        attempt();
      });
    }

    /**
     * Attachment cards may show only a thumbnail; the filename can live in an
     * aria-label such as "移除图片 image.jpg" rather than in innerText. Read
     * both so a successful attachment is not mistaken for a swallowed change
     * and written a second time.
     */
    function composerHasFiles(card, files) {
      if (!card || !files || files.length === 0) return true;
      var text = "";
      try { text = String(card.innerText || ""); } catch (error) { text = ""; }
      var meta = [];
      try {
        Array.prototype.forEach.call(card.querySelectorAll("[aria-label], [title], img[alt]"), function (node) {
          meta.push(node.getAttribute("aria-label") || "", node.getAttribute("title") || "", node.getAttribute("alt") || "");
        });
      } catch (error) { /* fall back to innerText only */ }
      var haystack = text + "\n" + meta.join("\n");
      return files.every(function (file) { return haystack.indexOf(file.name) !== -1; });
    }

    /** Poll the composer for the attachment cards' filenames. */
    function waitForComposerFiles(card, files, timeout) {
      return new Promise(function (resolve) {
        var deadline = Date.now() + timeout;
        var tick = function () {
          var live = card;
          try { live = document.querySelector("[data-composer-card]") || card; } catch (error) { live = card; }
          var attached = composerHasFiles(live, files);
          if (attached || Date.now() >= deadline) { resolve(attached); return; }
          setTimeout(tick, 200);
        };
        tick();
      });
    }

    /** Whether two listings show the same entries (name, kind, size, mtime). */
    function sameEntries(left, right) {
      var a = left || [];
      var b = right || [];
      if (a.length !== b.length) return false;
      for (var i = 0; i < a.length; i += 1) {
        if (a[i].name !== b[i].name) return false;
        if (!!a[i].dir !== !!b[i].dir) return false;
        if (a[i].size !== b[i].size) return false;
        if (a[i].mtime !== b[i].mtime) return false;
      }
      return true;
    }

    /**
     * Archive all sessions of a workspace. DSH 0.4 and 0.3.0-rc.4 expose
     * the atomic archiveAllSessions call; older builds fall back to awaiting
     * each per-session call so a rejection can never be reported as success.
     * @param {object} service - ctx.workspaces
     * @param {object} item - workspace menu state (id is its workspaceId)
     * @returns {Promise<number>} number of sessions archived by this call
     */
    function archiveWorkspaceSessions(service, item) {
      if (service && typeof service.archiveAllSessions === "function") {
        var workspaceId = item.id || item.workspaceId;
        return Promise.resolve().then(function () { return service.archiveAllSessions(workspaceId); })
          .then(function (archived) { return Array.isArray(archived) ? archived.length : 0; });
      }
      if (!service || typeof service.archiveSession !== "function") {
        return Promise.reject(new Error(t("当前版本没有工作区服务")));
      }
      var ids = Array.isArray(item.sessionIds) ? item.sessionIds.slice() : [];
      var index = 0;
      var done = 0;
      var next = function () {
        if (index >= ids.length) return Promise.resolve(done);
        var id = ids[index];
        index += 1;
        return Promise.resolve().then(function () { return service.archiveSession(id); }).then(function () {
          done += 1;
          return next();
        });
      };
      return next();
    }

  function FileExplorerPanel() {
      // Resolve the language before anything renders, so every t() call in this
      // pass uses it.
      var langRef = useRef(readStoredLang());
      currentLang = resolveLang(langRef.current);
      var [deviceProfile, setDeviceProfile] = useState(function () { return DEVICE_PROFILE || readDeviceProfile(); });
      var [listing, setListing] = useState(function () {
        return pendingExternalOpen ? null : remembered.listing || null;
      });
      var [entryMeta, setEntryMeta] = useState(function () {
        if (!pendingExternalOpen && remembered.listing && remembered.entryMeta && remembered.entryMetaPath === remembered.listing.path) return remembered.entryMeta;
        return {};
      });
      var entryMetaRef = useRef(entryMeta);
      entryMetaRef.current = entryMeta;
      /** How many rows are painted before the next idle chunk (huge folders). */
      /** Scroll window used by the virtual list/grid. */
      var [scrollTop, setScrollTop] = useState(0);
      var [viewportH, setViewportH] = useState(600);
      var [viewportW, setViewportW] = useState(800);
      var scrollRaf = useRef(0);
      var [status, setStatus] = useState(function () {
        return !pendingExternalOpen && remembered.listing ? "ready" : "loading";
      });
      var [error, setError] = useState(null);
      var [errorCode, setErrorCode] = useState(null);
      var [blockedPath, setBlockedPath] = useState(null);
      var accessReloadRef = useRef("");
      var previewAccessReloadRef = useRef("");
      var [query, setQuery] = useState("");
      /** The keyboard hint pair stays visible until the user dismisses it once. */
      var [hintsOn, setHintsOn] = useState(function () { return readStoredJson("dsh-file-explorer:hints", true) !== false; });
      /** Hits and duration of the last host search, for the footer. */
      var [searchTiming, setSearchTiming] = useState(null);
      /** Search scope: the current folder only, or the whole subtree; and names versus contents. */
      var initialSearch = useRef(null);
      if (initialSearch.current === null) initialSearch.current = initialSearchFilters();
      var [searchDeep, setSearchDeep] = useState(initialSearch.current.deep);
      var [searchMode, setSearchMode] = useState(initialSearch.current.mode);
      var [searchType, setSearchType] = useState(initialSearch.current.type);
      var [searchMin, setSearchMin] = useState(initialSearch.current.min);
      var [searchMax, setSearchMax] = useState(initialSearch.current.max);
      var [searchUnit, setSearchUnit] = useState(initialSearch.current.unit);
      var [searchPanelOpen, setSearchPanelOpen] = useState(false);
      var [searchPanelAnchor, setSearchPanelAnchor] = useState(null);
      var searchFilterBtnRef = useRef(null);
      var searchFiltersActive = searchType !== "all" || searchMin !== null || searchMax !== null || searchDeep || searchMode === "content";
      var [searchResult, setSearchResult] = useState(null);
      var [searchBusy, setSearchBusy] = useState(false);
      /** Sidebar layout: open flag plus its width, remembered per machine. */
      var [sideConf, setSideConf] = useState(function () {
        var stored = readStoredJson(SIDEBAR_KEY, null);
        return {
          open: readPrefs().startSideOpen !== false,
          width: stored && typeof stored.width === "number" ? Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, stored.width)) : SIDEBAR_DEFAULT,
        };
      });
      /** Well-known folders reported by the host (桌面/文稿/…). */
      var [sideShortcuts, setSideShortcuts] = useState([]);
      /** The user's pinned folders. */
      var [sideFavorites, setSideFavorites] = useState(function () {
        // Favourites hold folders only; a file kept by an older build is dropped.
        return readStoredJson(FAVORITES_KEY, []).filter(function (item) { return item && item.dir === true; });
      });
      /** Which sidebar row is showing: {kind, id} or null for none. */
      var [sideActive, setSideActive] = useState(null);
      /** Context menu opened from a sidebar row. */
      var [sideMenu, setSideMenu] = useState(null);
      var [sideMenuBox, setSideMenuBox] = useState(null);
      /**
       * Close every menu except the one about to open: the row menu, the
       * sidebar menu and the toolbar popup must never be on screen together.
       * @param {string} keep - "row" | "side" | "popup"
       * @returns {void}
       */
      var closeOtherMenus = function (keep) {
        setSubmenu(null);
        if (keep !== "row") setMenu(null);
        if (keep !== "side") setSideMenu(null);
        if (keep !== "popup") setPopup(null);
      };

      /** The open row menu, measured after render so it never spills off screen. */
      var menuRef = useRef(null);
      var [menuBox, setMenuBox] = useState(null);
      var [submenu, setSubmenu] = useState(null);
      /** The open sidebar menu, so an outside click can be told apart. */
      var sideMenuRef = useRef(null);
      /** Close the sidebar menu on any click outside it. */
      useLayoutEffect(function () {
        if (!sideMenu || !sideMenuRef.current) { setSideMenuBox(null); return; }
        var node = sideMenuRef.current;
        var rect = node.getBoundingClientRect();
        var vw = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var vh = (typeof window !== "undefined" && window.innerHeight) || 800;
        var margin = 8;
        var left = Math.max(margin, Math.min(sideMenu.x, vw - rect.width - margin));
        var top = Math.max(margin, Math.min(sideMenu.y, vh - rect.height - margin));
        var maxHeight = rect.height > vh - margin * 2 ? vh - margin * 2 : vh - top - margin;
        setSideMenuBox({ left: left, top: top, maxHeight: Math.max(120, Math.floor(maxHeight)) });
      }, [sideMenu]);

      useEffect(function () {
        if (!sideMenu) return undefined;
        var close = function (event) {
          if (sideMenuRef.current && event && event.target && sideMenuRef.current.contains(event.target)) return;
          setSideMenu(null);
        };
        // click, not mousedown: closing on mousedown unmounted the item before
        // its own click fired, which made every menu entry look dead.
        window.addEventListener("click", close);
        return function () { window.removeEventListener("click", close); };
      }, [sideMenu]);
      /** The previewed file changed on disk since it was opened. */
      var [previewStale, setPreviewStale] = useState(false);
      /** Set when a save is refused because the file changed underneath. */
      var [editorConflict, setEditorConflict] = useState(null);
      /** Quick Look overlay: the entry and the payload loaded for it. */
      var [quickLook, setQuickLook] = useState(null);
      /** The Quick Look overlay, focused while it is open. */
      var quickRef = useRef(null);
      /** Latest selection, so a background refresh can keep it. */
      var selectionRef = useRef(null);
      var [quickData, setQuickData] = useState(null);
      /** Folder row the drag is currently over. */
      var [dropTarget, setDropTarget] = useState(null);
      var watchRef = useRef({ dir: null, preview: null, busy: false });
      var loadRef = useRef(null);
      var previewPathRef = useRef(null);
      var [showHidden, setShowHiddenState] = useState(readStoredHidden);
      /** Show or hide dotfiles, and remember it. */
      var setShowHidden = function (next) {
        storeHidden(next);
        setShowHiddenState(next);
      };
      var SORT_DEFAULT_DIR = { name: "asc", type: "asc", size: "desc", mtime: "desc", birthtime: "desc", atime: "desc" };
      var startRestoreView = readPrefs().restoreView !== false;
      var initialSort = startRestoreView ? readStoredSort() : null;
      var [sort, setSort] = useState(initialSort ? initialSort.sort : "name");
      var [sortDir, setSortDir] = useState(initialSort ? initialSort.sortDir : "asc");
      var [view, setView] = useState(function () {
        if (readPrefs().restoreView === false) return "list";
        var stored = readStoredView();
        return remembered.view || stored || "list";
      });
      /** K=kind filter of the grouped view; null means "show every group". */
      var [groupFilter, setGroupFilter] = useState(null);
      var [groupStyle, setGroupStyleState] = useState(readStoredGroupStyle);
      /** Change the grouped-view look, and remember it. */
      var setGroupStyle = function (next) {
        storeGroupStyle(next);
        setGroupStyleState(next);
      };
      // Restore the selection when the panel remounts after switching conversations.
      // The in-memory remembered.listing is the same snapshot the list initialises from.
      var rememberedSelection = null;
      var rememberedSelectionPaths = [];
      if (remembered.listing && remembered.selectionPath) {
        var rememberedEntries = remembered.listing.entries || [];
        rememberedSelection = rememberedEntries.filter(function (entry) { return entry.path === remembered.selectionPath; })[0] || null;
        if (rememberedSelection) {
          rememberedSelectionPaths = (Array.isArray(remembered.selectionPaths) ? remembered.selectionPaths : []).filter(function (path) {
            return rememberedEntries.some(function (entry) { return entry.path === path; });
          });
          if (rememberedSelectionPaths.indexOf(rememberedSelection.path) === -1) rememberedSelectionPaths.push(rememberedSelection.path);
        }
      }
      var rememberedAnchorValid = rememberedSelection && remembered.anchorPath && rememberedSelectionPaths.indexOf(remembered.anchorPath) !== -1;
      var [selected, setSelected] = useState(rememberedSelection);
      var [selectedPaths, setSelectedPaths] = useState(rememberedSelectionPaths);
      var [anchorPath, setAnchorPath] = useState(rememberedAnchorValid ? remembered.anchorPath : (rememberedSelection ? rememberedSelection.path : null));
      useEffect(function () {
        remembered.selectionPath = selected ? selected.path : null;
        remembered.selectionPaths = selectedPaths.slice();
        remembered.anchorPath = anchorPath;
      }, [selected, selectedPaths, anchorPath]);
      var [undoStack, setUndoStack] = useState([]);
      var [popup, setPopup] = useState(null);
      var [popupBox, setPopupBox] = useState(null);
      var popupRef = useRef(null);
      /** Workspace rows, read when the switcher opens. */
      var [wsItems, setWsItems] = useState([]);
      /** Entries being dragged out of the list, while a drag is in flight. */
      var [dragEntries, setDragEntries] = useState(null);
      /** Whether the drag is hovering the "drop into the conversation" strip. */
      var [dropHot, setDropHot] = useState(false);
      // The toolbar toggle changes the live pane; 打开右侧面板 sets only the
      // next startup's default visibility via startPaneOpen.
      var [paneState, setPaneState] = useState(function () {
        var stored = readStoredPane();
        return { visible: readPrefs().startPaneOpen === true, mode: stored.mode };
      });
      /** The entry the right pane is showing; right-click does not replace it. */
      var [paneEntry, setPaneEntry] = useState(function () { return paneState.visible && rememberedSelection ? rememberedSelection : null; });
      var paneVisible = paneState.visible;
      var paneMode = "preview"; // legacy stored schema only; preview and attributes are now unified
      /**
       * Change the pane's visibility and mode together, so the stored value and
       * the new state always agree.
       * @param {boolean} visible - whether the pane is open
       * @param {string} mode - "preview" or "info"
       */
      function setPaneBoth(visible, mode) {
        var next = { visible: !!visible, mode: mode === "info" ? "info" : "preview" };
        storePane(next.visible, next.mode);
        setPaneState(next);
      }
      function setPaneVisible(next) {
        setPaneBoth(next, paneMode);
        if (!next) return;
        var entry = selected || (rows && rows[0]) || null;
        if (!entry) return;
        if (!selected) {
          setSelected(entry);
          setSelectedPaths([entry.path]);
          setAnchorPath(entry.path);
        }
        fillPane(entry);
      }
      function setPaneMode(next) { setPaneBoth(paneVisible, next); }
      var [addressDraft, setAddressDraft] = useState(null);
      var addressRef = useRef(null);
      var rootRef = useRef(null);
      /** One stable cache key per mount: keeps a stale 400 for /raw from hiding previews. */
      var rawCacheBustRef = useRef(Date.now());
      var [preview, setPreview] = useState(null);
      var [previewStatus, setPreviewStatus] = useState("idle");
      var [activeSheet, setActiveSheet] = useState(0);
      var [jsonOpen, setJsonOpen] = useState({});
      var [jsonRaw, setJsonRaw] = useState(false);

      var [details, setDetails] = useState(null);
      var [detailsStatus, setDetailsStatus] = useState("idle");
      var [folderPreview, setFolderPreview] = useState(null);
      var [folderPreviewPick, setFolderPreviewPick] = useState(0);
      var [propsExpanded, setPropsExpanded] = useState(false);
      var [notice, setNotice] = useState(null);
      var [menu, setMenu] = useState(null);
      var [dialog, setDialog] = useState(null);
      var [about, setAbout] = useState(null);
      var [clipboard, setClipboard] = useState(remembered.clipboard);
      /** In-flight upload progress: { name, loaded, total } or null. */
      var [upload, setUpload] = useState(null);
      /** Settings-centre preferences (density, icon size, terminal font, …). */
      var statePrefs = useState(readPrefs);
      var prefs = statePrefs[0];
      var setPrefsState = statePrefs[1];
      // Access mode lives on the host: DSH Desktop strips plugin cookies.
      useEffect(function () {
        var alive = true;
        apiGet("/access").then(function (result) {
          if (!alive || !result.ok || !result.body) return;
          var next = result.body.mode === "enhanced" ? "enhanced" : "default";
          if (readPrefs().accessMode !== next) setPrefsState(writePrefs({ accessMode: next }));
        }).catch(function () { /* keep local prefs until the host can be reached */ });
        return function () { alive = false; };
      }, []);
      var windowGlassPlatform = String((deviceProfile && deviceProfile.platform) || "");
      if (!windowGlassPlatform) {
        try { windowGlassPlatform = String((navigator && navigator.platform) || ""); } catch (error) { windowGlassPlatform = ""; }
      }
      var windowGlassSupported = CLIENT_SURFACE === "desktop" && /darwin|mac/i.test(windowGlassPlatform);
      var windowGlassReady = windowGlassSupported && !!themeRef.current && typeof themeRef.current.overrideTokens === "function";
      // 静光 / 暗夜 are fully opaque baked wallpapers: ignore the window
      // transparency slider for those presets, just like the old Still look.
      var fixedGlassWall = (prefs.glassWall === "still" || prefs.glassWall === "night") && !prefs.glassImageId;
      var windowGlassOn = windowGlassReady && glassOn(prefs) && !fixedGlassWall;
      var fontStyle = fontStyleOf(prefs.fontStyle);
      var activeThemeStyle = themeStyleOf(prefs.themeStyle);
      var activeThemeDef = THEME_STYLE_DEFS[activeThemeStyle];
      useEffect(function () {
        var cls = fontStyle === "auto" ? "" : "dfx-font-" + fontStyle;
        if (cls) document.body.classList.add(cls);
        return function () { if (cls) document.body.classList.remove(cls); };
      }, [fontStyle]);
      useEffect(function () {
        document.body.setAttribute("data-dfx-theme", activeThemeStyle);
        return function () {
          if (document.body.getAttribute("data-dfx-theme") === activeThemeStyle) document.body.removeAttribute("data-dfx-theme");
        };
      }, [activeThemeStyle]);
      var glassTransparency = Number(prefs.glassTransparency);
      if (!isFinite(glassTransparency)) glassTransparency = 50;
      glassTransparency = Math.max(0, Math.min(100, glassTransparency));
      var glassAlpha = (100 - glassTransparency) / 100;
      // Even at 100% transparency keep a light tint so the chosen glass
      // background remains distinguishable while the desktop shows through.
      var glassWallAlpha = windowGlassOn ? Math.max(glassAlpha, .18) : 1;
      var glassImageAlpha = windowGlassOn ? Math.max(glassAlpha, .40) : 1;
      var [glassImageUrl, setGlassImageUrl] = useState(null);
      useEffect(function () {
        var id = prefs.glassImageId || "";
        setGlassImageUrl(null);
        if (activeThemeStyle !== "glass") return undefined;
        if (!id || typeof indexedDB === "undefined") return undefined;
        var cancelled = false;
        var url = null;
        glassImageGet(id).then(function (row) {
          if (cancelled || !row || !row.blob) return;
          url = URL.createObjectURL(row.blob);
          setGlassImageUrl(url);
        }).catch(function () { /* custom image storage unavailable */ });
        return function () {
          cancelled = true;
          if (url) { try { URL.revokeObjectURL(url); } catch (error) { /* already gone */ } }
        };
      }, [prefs.glassImageId, activeThemeStyle]);
      var glassImageFit = glassImageFitSpec(prefs.glassImageFit);
      // Keep the current 50% look exact, while letting 100% clear the cards too.
      var glassSurfacePct = 100 - glassTransparency;
      // Lighter non-still glass: let wallpaper detail show through more.
      // 静光 keeps its own !important 16/18/40/22% overrides in CSS.
      var glassPane = 18 + glassSurfacePct * .32;
      var glassTint = 14 + glassSurfacePct * .30;
      var glassMenu = 28 + glassSurfacePct * .42;
      var glassFoot = Math.max(Math.round(glassPane), 36);
      /** Reveal the native macOS window vibrancy while the panel is mounted. */
      useEffect(function () {
        var theme = themeRef.current;
        if (!windowGlassOn || !theme || typeof theme.overrideTokens !== "function") return undefined;
        var dispose = theme.overrideTokens("@maxbill/dsh-file-explorer/window-glass", {
          "--dsw-alias-bg-base": {
            light: "rgba(247, 248, 251, " + glassAlpha.toFixed(2) + ")",
            dark: "rgba(17, 18, 23, " + glassAlpha.toFixed(2) + ")",
          },
        });
        return function () {
          try { if (typeof dispose === "function") dispose(); } catch (error) { /* theme already disposed */ }
        };
      }, [windowGlassOn, glassAlpha]);
      /** Give every icon-only control a theme-aware tooltip. */
      useEffect(function () { return installTooltipEnhancer(); }, []);
      /** Remember the search filters only when the setting asks for it. */
      useEffect(function () {
        if (prefs.rememberSearchFilters !== true) return;
        storeJson(SEARCH_FILTERS_KEY, {
          deep: searchDeep,
          mode: searchMode,
          type: searchType,
          min: searchMin,
          max: searchMax,
          unit: searchUnit,
        });
      }, [searchDeep, searchMode, searchType, searchMin, searchMax, searchUnit, prefs.rememberSearchFilters]);

      /** Git decorations for the folder on screen: { repo, entries }. */
      var [gitMap, setGitMap] = useState(null);
      var [gitStatuses, setGitStatuses] = useState({});
      /** Repository and branch backing the decorations, for the footer. */
      var [gitInfo, setGitInfo] = useState(null);
      /** Free space of the volume holding the current folder, when the host reports it. */
      var [volume, setVolume] = useState(null);
      var volumeRef = useRef({ path: null, at: 0 });
      /** Git decoration refresh bookkeeping: index stamp, last run, adaptive gap. */
      var gitWatchRef = useRef({ stamp: null, at: 0, interval: 5000, busy: false });
      var refreshGitRef = useRef(null);
      /** How many paths the decorations cover, for the footer chip. */
      var gitChanges = gitMap && gitMap.entries
        ? Object.keys(gitMap.entries).filter(function (path) {
          return !(prefs.gitUntracked === false && gitMap.entries[path] === "untracked");
        }).length
        : 0;

      /** Per-state counts for the footer legend (directories excluded). */
      var gitStats = useMemo(function () {
        var map = gitMap && gitMap.entries;
        if (!map) return [];
        var counts = {};
        Object.keys(map).forEach(function (path) {
          var letter = map[path];
          if (letter === "dir") return;
          if (letter === "untracked" && prefs.gitUntracked === false) return;
          counts[letter] = (counts[letter] || 0) + 1;
        });
        var labels = { M: "M", A: "A", R: "R", untracked: "U", conflict: "!" };
        var titles = { M: t("已修改"), A: t("已暂存"), R: t("已重命名"), untracked: t("未跟踪"), conflict: t("合并冲突") };
        return Object.keys(labels).filter(function (key) { return counts[key]; }).map(function (key) {
          return { letter: key, label: labels[key], count: counts[key], title: titles[key] + " " + String(counts[key]) };
        });
      }, [gitMap, prefs.gitUntracked]);

      var gitDirs = useMemo(function () {
        var dirs = new Set();
        var map = gitMap && gitMap.entries;
        if (!map) return dirs;
        var root = gitMap.repo ? gitMap.repo.replace(/\/+$/, "") : "";
        var keys = Object.keys(map).filter(function (path) {
          return !(prefs.gitUntracked === false && map[path] === "untracked");
        });
        for (var i = 0; i < keys.length; i += 1) {
          var dir = parentOf(keys[i]);
          while (dir && dir.length > root.length && !dirs.has(dir)) {
            dirs.add(dir);
            var next = parentOf(dir);
            if (next === dir) break;
            dir = next;
          }
        }
        return dirs;
      }, [gitMap, prefs.gitUntracked]);

      /** How many changed paths sit under each folder, for the folder badge. */
      var gitDirCounts = useMemo(function () {
        var counts = new Map();
        var map = gitMap && gitMap.entries;
        if (!map) return counts;
        var root = gitMap.repo ? gitMap.repo.replace(/\/+$/, "") : "";
        Object.keys(map).forEach(function (path) {
          if (prefs.gitUntracked === false && map[path] === "untracked") return;
          var dir = parentOf(path);
          while (dir && dir.length > root.length) {
            counts.set(dir, (counts.get(dir) || 0) + 1);
            var next = parentOf(dir);
            if (next === dir) break;
            dir = next;
          }
        });
        return counts;
      }, [gitMap, prefs.gitUntracked]);
      /** True when the browser runs on another machine than the host. */
      /** Repository changes grouped for the change dialog. */
      var changeGroups = useMemo(function () {
        var repo = gitInfo && gitInfo.repo ? gitInfo.repo.replace(/\/+$/, "") : "";
        var map = gitStatuses || {};
        var buckets = { conflict: [], staged: [], unstaged: [], untracked: [] };
        Object.keys(map).forEach(function (path) {
          var item = map[path];
          if (!item || !item.letter) return;
          var rel = repo && path.indexOf(repo + "/") === 0 ? path.slice(repo.length + 1) : path;
          var key = item.letter === "conflict" ? "conflict" : item.letter === "untracked" ? "untracked" : item.staged ? "staged" : "unstaged";
          buckets[key].push({ path: path, rel: rel, letter: item.letter });
        });
        Object.keys(buckets).forEach(function (key) {
          buckets[key].sort(function (left, right) { return left.rel.localeCompare(right.rel); });
        });
        return [
          { id: "conflict", title: t("合并冲突"), items: buckets.conflict },
          { id: "staged", title: t("已暂存"), items: buckets.staged },
          { id: "unstaged", title: t("未暂存"), items: buckets.unstaged },
          { id: "untracked", title: t("未跟踪"), items: buckets.untracked },
        ].filter(function (group) { return group.items.length > 0; });
      }, [gitStatuses, gitInfo]);

      var [remoteMode, setRemoteMode] = useState(false);
      var [termOpen, setTermOpen] = useState(function () { return remembered.termOpen === true; });
      var [termFull, setTermFull] = useState(function () { return remembered.termFull === true; });
      var [termCwd, setTermCwd] = useState(function () { return remembered.termCwd || ""; });
      var [termHeight, setTermHeight] = useState(function () {
        var saved = null;
        try { saved = Number(window.localStorage.getItem("dfx.termHeight")); } catch (error) { saved = null; }
        var maxHeight = Math.max(220, Math.floor((window.innerHeight || 800) / 2));
        return saved >= 180 ? Math.min(saved, maxHeight) : 260;
      });

      /** Open the docked terminal at a folder. */
      function openTerminalAt(target) {
        var folder = target || (listing ? listing.path : remembered.path);
        if (!folder) return;
        remembered.termCwd = folder;
        remembered.termOpen = true;
        setTermCwd(folder);
        setTermOpen(true);
      }

      /** Remember fullscreen across panel remounts (window switches). */
      useEffect(function () {
        remembered.termFull = termFull === true;
      }, [termFull]);

      /** Esc leaves the immersive terminal. */
      useEffect(function () {
        if (!termFull) return undefined;
        var onKey = function (event) {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setTermFull(false);
          }
        };
        window.addEventListener("keydown", onKey, true);
        return function () { window.removeEventListener("keydown", onKey, true); };
      }, [termFull]);

      /** Hide the dock (its shell is closed by the dock itself). */
      function hideTerminal() {
        remembered.termOpen = false;
        remembered.termFull = false;
        setTermFull(false);
        setTermOpen(false);
      }

      /** Drag the top edge to grow or shrink the dock, capped at half the window. */
      function startTermDrag(event) {
        if (!event || event.button !== 0) return;
        event.preventDefault();
        var startY = event.clientY;
        var startHeight = termHeight;
        var maxHeight = Math.max(220, Math.floor((window.innerHeight || 800) / 2));
        var move = function (moveEvent) {
          var next = Math.max(180, Math.min(maxHeight, startHeight - (moveEvent.clientY - startY)));
          setTermHeight(next);
          try { window.localStorage.setItem("dfx.termHeight", String(next)); } catch (error) {}
        };
        var up = function () {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }
      /** Editor state when a text file is being edited in the pane. */
      var [editor, setEditor] = useState(null);
      var [busy, setBusy] = useState(false);
      var sendToSessionBusyRef = useRef(false);
      var [navMotion, setNavMotion] = useState({ dir: null, seq: 0 });
      var [anim, setAnimState] = useState(readStoredAnim);
      var animRef = useRef(anim);
      animRef.current = anim;
      var [panelIn, setPanelIn] = useState(function () { return !remembered.listing; });
      useEffect(function () {
        // The first open may animate; returning from another DSH panel should
        // paint the cached listing immediately instead of replaying the
        // folder-switch animation.
        if (!anim.enabled || remembered.listing) { setPanelIn(false); return undefined; }
        setPanelIn(true);
        // Longest built-in panel animation is 520ms; keep a small margin.
        var timer = setTimeout(function () { setPanelIn(false); }, 600);
        return function () { clearTimeout(timer); };
      }, [anim.enabled, anim.effect]);

      // Release the animation class (and the continuous will-change layer) as
      // soon as the effect is over. Also drop a stale direction when animations
      // are turned off so re-enabling them does not replay an old transition.
      useEffect(function () {
        if (!navMotion.dir) return undefined;
        if (!anim.enabled) {
          setNavMotion({ dir: null, seq: navMotion.seq });
          return undefined;
        }
        var timer = setTimeout(function () {
          setNavMotion(function (current) { return current.dir ? { dir: null, seq: current.seq } : current; });
        }, 600);
        return function () { clearTimeout(timer); };
      }, [navMotion.dir, navMotion.seq, anim.enabled]);

      /** Change the transition settings, and remember them. */
      var setAnim = function (next) {
        storeAnim(next);
        setAnimState(next);
      };
      var [langPref, setLangPref] = useState(langRef.current);
      langRef.current = langPref;
      var navSeqRef = useRef(0);
      var requestSeq = useRef(0);
      var loadAbortRef = useRef(null);
      var previewSeqRef = useRef(0);
      var previewAbortRef = useRef(null);
      var detailsSeqRef = useRef(0);
      var detailsAbortRef = useRef(null);
      /** The last folder opened from this spot; a second double-click from the same gesture is ignored. */
      var openGuardRef = useRef({ at: 0, x: -1, y: -1, path: null });
      var rowsRef = useRef(null);
      /** Seed for the inline JSON editor: stable while typing so the caret survives. */
      var jsonEditRef = useRef({ text: "", rev: 0 });
      var searchRef = useRef(null);
      var previewRef = useRef(null);
      var detailsRef = useRef(null);
      var listingRef = useRef(null);
      var uploadInputRef = useRef(null);
      var folderInputRef = useRef(null);

      listingRef.current = listing;

      var notify = useCallback(function (text, tone) {
        setNotice({ text: text, tone: tone || "info" });
      }, []);

      /** Pointer drag state for the sidebar's outer edge. */
      var sideDragRef = useRef(null);

      /**
       * Drag the sidebar's outer edge to resize it. Pointer capture keeps the
       * moves coming even when the cursor leaves the thin handle.
       * @param {object} event - pointerdown on the handle
       * @returns {void}
       */
      var startSideResize = function (event) {
        var handle = event && event.currentTarget;
        if (!handle) return;
        if (event.preventDefault) event.preventDefault();
        var aside = handle.parentElement;
        var body = aside && aside.parentElement ? aside.parentElement : null;
        sideDragRef.current = { left: body ? body.getBoundingClientRect().left : 0, id: event.pointerId };
        try { if (handle.setPointerCapture && event.pointerId !== undefined) handle.setPointerCapture(event.pointerId); } catch (error) { /* older engines */ }
      };

      /** Resize while the pointer moves. */
      var moveSideResize = function (event) {
        var drag = sideDragRef.current;
        if (!drag) return;
        var width = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.round(event.clientX - drag.left)));
        setSideConf(function (current) { return { open: current.open, width: width }; });
      };

      /** Finish the drag and remember the width. */
      var endSideResize = function (event) {
        var drag = sideDragRef.current;
        if (!drag) return;
        sideDragRef.current = null;
        var handle = event && event.currentTarget;
        try { if (handle && handle.releasePointerCapture && drag.id !== undefined) handle.releasePointerCapture(drag.id); } catch (error) { /* already released */ }
        setSideConf(function (current) {
          storeJson(SIDEBAR_KEY, current);
          return current;
        });
      };

      /** Remember the sidebar layout on this machine. */
      var saveSideConf = useCallback(function (next) {
        var merged = { open: next.open !== false, width: Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, next.width || SIDEBAR_DEFAULT)) };
        setSideConf(merged);
        storeJson(SIDEBAR_KEY, merged);
      }, []);

      /** Persist the pinned folders. */
      var saveFavorites = useCallback(function (next) {
        setSideFavorites(next);
        storeJson(FAVORITES_KEY, next);
      }, []);

      /** Load the well-known folders once, from the host. */
      useEffect(function () {
        apiGet("/shortcuts").then(function (result) {
          if (!result.ok || !result.body || !Array.isArray(result.body.shortcuts)) return;
          setSideShortcuts(result.body.shortcuts);
          var home = result.body.shortcuts.filter(function (item) { return item && item.id === "home"; })[0];
          homePathRef.current = (home && home.path) || "";
          if (!homeJumpedRef.current && homePathRef.current && readPrefs().startLocation === "home") {
            homeJumpedRef.current = true;
            if (!listingRef.current || listingRef.current.path !== homePathRef.current) load(homePathRef.current);
          }
        }).catch(function () { /* 常用 simply stays empty */ });
      }, []);

      /**
       * Is this folder pinned?
       * @param {string} path - absolute path
       * @returns {boolean} true when it is in the favourites
       */
      var isFavorite = function (path) {
        return sideFavorites.some(function (item) { return item.path === path; });
      };

      /**
       * Open the info pane for a path (sidebar rows only carry a path).
       * @param {string} target - absolute path
       * @returns {void}
       */
      var sideShowInfo = function (target) {
        apiGet("/stat", { path: target }).then(function (result) {
          if (result.ok) openInfo(result.body);
          else notify(t("无法读取详情"), "error");
        }).catch(function () { notify(t("无法读取详情"), "error"); });
      };

      /** Confirm and delete one workspace; its sessions are left alone. */
      var askDeleteWorkspace = function (item) {
        var service = workspacesRef.current;
        if (!service || typeof service.delete !== "function") { notify(t("当前版本没有工作区服务"), "error"); return; }
        setDialog({
          kind: "confirm",
          title: t("删除工作区"),
          confirmLabel: t("删除"),
          message: [
            t("确认删除工作区 "),
            h("strong", { key: "name", className: "dfx-dialog-em" }, item.title || basenameOf(item.path)),
            t(" ？工作区里的会话不会被删除。"),
          ],
          onConfirm: function () {
            service.delete(item.id).then(function () {
              setWsItems(readWorkspaces(service));
              notify(t("已删除工作区"), "info");
            }, function (error) {
              notify(String((error && (error.message || error.code)) || t("删除失败")).slice(0, 120), "error");
            });
          },
        });
      };

      /** Confirm and archive every session the workspace holds. */
      var askArchiveWorkspace = function (item) {
        var service = workspacesRef.current;
        if (!service || (typeof service.archiveAllSessions !== "function" && typeof service.archiveSession !== "function")) { notify(t("当前版本没有工作区服务"), "error"); return; }
        var ids = item.sessionIds || [];
        if (ids.length === 0) { notify(t("这个工作区还没有会话"), "info"); return; }
        setDialog({
          kind: "confirm",
          title: t("归档工作区"),
          confirmLabel: t("归档"),
          message: [tf("确认归档 {name} 里的 {n} 个会话？", { name: item.title || basenameOf(item.path), n: String(ids.length) })],
          onConfirm: function () {
            setBusy(true);
            archiveWorkspaceSessions(service, item).then(function (count) {
              setBusy(false);
              setWsItems(readWorkspaces(service));
              notify(tf("已归档 {n} 个会话", { n: String(count) }), "info");
            }, function (error) {
              setBusy(false);
              setWsItems(readWorkspaces(service));
              notify(tf("归档失败：{reason}", { reason: String((error && (error.message || error.code)) || error) }), "error");
            });
          },
        });
      };

      /** Confirm, then permanently empty the trash. */
      var askEmptyTrash = function () {
        setDialog({
          kind: "confirm",
          title: t("清空回收站"),
          danger: true,
          confirmLabel: t("清空"),
          message: [t("回收站里的文件会被永久删除，无法恢复。")],
          onConfirm: function () {
            postOk("/empty-trash").then(function (body) {
              var count = body && typeof body.removed === "number" ? body.removed : 0;
              notify(tf("已清空回收站（{n} 项）", { n: String(count) }), "info");
              var current = listingRef.current;
              load(current ? current.path : null, undefined, "neutral");
            }, function (failure) {
              notify(tf("清空失败：{reason}", { reason: String((failure && failure.message) || failure) }), "error");
            });
          },
        });
      };

      /** Confirm, then put every trashed entry back. */
      var doRestoreAllTrash = function () {
        setDialog({
          kind: "confirm",
          title: t("还原所有文件"),
          confirmLabel: t("还原"),
          message: [t("回收站里的文件会回到原来的位置；找不到原位置的会放到主目录。")],
          onConfirm: function () {
            postOk("/restore-all").then(function (body) {
              var count = body && typeof body.restored === "number" ? body.restored : 0;
              notify(count > 0 ? tf("已还原 {n} 项", { n: String(count) }) : t("回收站是空的"), "info");
              var current = listingRef.current;
              load(current ? current.path : null, undefined, "neutral");
            }, function (failure) {
              notify(tf("还原失败：{reason}", { reason: String((failure && failure.message) || failure) }), "error");
            });
          },
        });
      };

      /** Pin or unpin one file or folder. */
      var toggleFavorite = function (entry) {
        if (!entry) return;
        if (isFavorite(entry.path)) {
          saveFavorites(sideFavorites.filter(function (item) { return item.path !== entry.path; }));
          notify(t("已取消收藏"));
        } else {
          saveFavorites(sideFavorites.concat([{ path: entry.path, name: entry.name, dir: !!entry.dir }]));
          notify(t("已加入收藏"));
        }
      };

      /**
       * Open one sidebar row: folders navigate.
       * @param {object} target - {path, dir}
       * @param {object|null} active - row identity for the highlight
       * @returns {void}
       */
      var openSideTarget = function (target, active) {
        if (!target) return;
        setSideActive(active || null);
        var current = listingRef.current;
        // Clicking the active sidebar item again should just keep the current
        // listing; do not re-fetch the same directory.
        var norm = function (value) { return String(value || "").replace(/[\/]+$/, "") || "/"; };
        if (current && norm(current.path) === norm(target.path)) return;
        load(target.path, undefined, "in");
      };

      /** One sidebar row: icon, label, optional trailing content. */
      var sideRow = function (opts) {
        return h("div", {
          key: opts.key,
          className: "dfx-side-item" + (opts.active ? " dfx-side-item--on" : ""),
          title: opts.title || opts.label || "",
          role: "button",
          tabIndex: 0,
          onClick: opts.onClick,
          onContextMenu: opts.onContextMenu,
        },
          h("span", {
            className: "dfx-side-icon" + (opts.accent ? " dfx-side-icon--tinted" : ""),
            style: opts.accent
              ? { color: opts.accent, background: opts.accentBg || undefined }
              : undefined,
          }, opts.icon || null),
          h("span", { className: "dfx-side-name" }, opts.label),
          opts.trail || null);
      };

      /** The access sidebar: 常用 / 收藏 / 工作区. */
      var samePath = function (left, right) {
        var norm = function (value) { return String(value || "").replace(/\/+$/, "") || "/"; };
        return norm(left) === norm(right);
      };

      var renderSidebar = function () {
        var workspaces = readWorkspaces(workspacesRef.current);
        var rows = [];

        var hiddenPlaces = prefs.placesHide || [];
        rows.push(h("div", { className: "dfx-side-group", key: "g-common" }, t("常用")));
        sideShortcuts.filter(function (item) { return hiddenPlaces.indexOf(item.id) === -1; }).forEach(function (item) {
          var active = (sideActive && sideActive.kind === "shortcut" && sideActive.id === item.id)
            || (listing && samePath(listing.path, item.path));
          rows.push(sideRow({
            key: "s-" + item.id,
            icon: glyph(SHORTCUT_ICONS[item.id] || "folder", 14),
            accent: SHORTCUT_TINTS[item.id],
            label: currentLang === "en" ? item.labelEn : item.label,
            title: item.path,
            active: !!active,
            onClick: function () { openSideTarget({ path: item.path, dir: true }, { kind: "shortcut", id: item.id }); },
            onContextMenu: item.id === "trash" ? function (event) {
              event.preventDefault();
              event.stopPropagation();
              closeOtherMenus("side");
              setSideMenu({ x: event.clientX, y: event.clientY, kind: "trash", id: item.path, path: item.path });
            } : undefined,
          }));
        });
        if (sideShortcuts.length === 0) rows.push(h("div", { className: "dfx-side-empty", key: "g-common-empty" }, t("没有找到常用目录")));

        rows.push(h("div", { className: "dfx-side-group", key: "g-fav" }, t("收藏")));
        sideFavorites.forEach(function (item) {
          var active = (sideActive && sideActive.kind === "favorite" && sideActive.id === item.path)
            || (listing && samePath(listing.path, item.path));
          rows.push(sideRow({
            key: "f-" + item.path,
            icon: glyph(item.dir === false ? "file" : "folder", 14),
            accent: FAVORITE_TINT,
            label: item.name,
            title: item.path,
            active: !!active,
            onClick: function () {
              if (item.dir === false) {
                setSideActive({ kind: "favorite", id: item.path });
                var favoriteParent = parentOf(item.path);
                var favoriteCurrent = listingRef.current;
                var favoriteSelected = selectionRef.current;
                if (favoriteCurrent && samePath(favoriteCurrent.path, favoriteParent)
                  && favoriteSelected && samePath(favoriteSelected.path, item.path)) return;
                load(favoriteParent, item.path, "in");
              } else {
                openSideTarget({ path: item.path, dir: true }, { kind: "favorite", id: item.path });
              }
            },
            onContextMenu: function (event) {
              event.preventDefault();
              event.stopPropagation();
              closeOtherMenus("side");
              setSideMenu({ x: event.clientX, y: event.clientY, kind: "favorite", id: item.path });
            },
          }));
        });
        if (sideFavorites.length === 0) rows.push(h("div", { className: "dfx-side-empty", key: "g-fav-empty" }, t("在文件或文件夹上右键即可收藏")));

        if (workspaces.length > 0) {
          rows.push(h("div", { className: "dfx-side-group", key: "g-ws" }, t("工作区")));
          workspaces.forEach(function (item) {
            var active = (sideActive && sideActive.kind === "workspace" && sideActive.id === item.workspaceId)
              || (listing && samePath(listing.path, item.path));
            rows.push(sideRow({
              key: "w-" + item.workspaceId,
              icon: glyph("briefcase", 14),
              accent: "#3b82f6",
              accentBg: "color-mix(in srgb, #93c5fd 30%, transparent)",
              label: item.title || basenameOf(item.path),
              title: item.path,
              active: !!active,
              onClick: function () { openSideTarget({ path: item.path, dir: true }, { kind: "workspace", id: item.workspaceId }); },
              onContextMenu: function (event) {
                event.preventDefault();
                event.stopPropagation();
                closeOtherMenus("side");
                setSideMenu({
                  x: event.clientX,
                  y: event.clientY,
                  kind: "workspace",
                  id: item.workspaceId,
                  path: item.path,
                  title: item.title,
                  sessionIds: item.sessionIds || [],
                });
              },
            }));
          });
        }

        return h("aside", { className: "dfx-side", style: { width: sideConf.width + "px", flexBasis: sideConf.width + "px" } },
          h("div", { className: "dfx-side-scroll" }, rows),
          h("div", {
            className: "dfx-side-resizer",
            role: "separator",
            "aria-orientation": "vertical",
            onPointerDown: startSideResize,
            onPointerMove: moveSideResize,
            onPointerUp: endSideResize,
            onPointerCancel: endSideResize,
            onDoubleClick: function () { saveSideConf({ open: true, width: SIDEBAR_DEFAULT }); },
          }),
          sideMenu ? portalToBody(h("div", {
            className: "dfx-menu dfx-rowmenu dfx-side-menu" + (glassOn(prefs) ? " dfx-menu--glass" : ""),
            ref: sideMenuRef,
            style: sideMenuBox
              ? { left: sideMenuBox.left + "px", top: sideMenuBox.top + "px", maxHeight: sideMenuBox.maxHeight + "px" }
              : { left: sideMenu.x + "px", top: sideMenu.y + "px", visibility: "hidden" },
            onClick: function (event) { event.stopPropagation(); },
          },
            sideMenu.kind === "trash" ? [
              h("button", {
                key: "restore-all",
                className: "dfx-menu-item",
                onClick: function () { setSideMenu(null); doRestoreAllTrash(); },
              }, glyph("refresh", 14), t("还原所有文件")),
              h("button", {
                key: "empty-trash",
                className: "dfx-menu-item dfx-menu-item--danger",
                onClick: function () { setSideMenu(null); askEmptyTrash(); },
              }, glyph("trash", 14), t("清空回收站")),
            ] : sideMenu.kind === "workspace" ? [
              h("button", {
                key: "info",
                className: "dfx-menu-item",
                onClick: function () { sideShowInfo(sideMenu.path); setSideMenu(null); },
              }, glyph("info", 14), t("显示详情")),
              h("button", {
                key: "delete",
                className: "dfx-menu-item dfx-menu-item--danger",
                onClick: function () { var item = sideMenu; setSideMenu(null); askDeleteWorkspace(item); },
              }, glyph("trash", 14), t("删除工作区")),
              h("button", {
                key: "archive",
                className: "dfx-menu-item",
                onClick: function () { var item = sideMenu; setSideMenu(null); askArchiveWorkspace(item); },
              }, glyph("archive", 14), t("归档工作区")),
              h("button", {
                key: "show",
                className: "dfx-menu-item",
                onClick: function () { var item = sideMenu; setSideMenu(null); revealPath(item.path); },
              }, glyph("reveal", 14), t("在访达中显示")),
            ] : [
              h("button", {
                key: "info",
                className: "dfx-menu-item",
                onClick: function () { sideShowInfo(sideMenu.id); setSideMenu(null); },
              }, glyph("info", 14), t("显示详情")),
              h("button", {
                key: "rm",
                className: "dfx-menu-item dfx-menu-item--danger",
                onClick: function () {
                  var item = sideMenu;
                  setSideMenu(null);
                  saveFavorites(sideFavorites.filter(function (row) { return row.path !== item.id; }));
                  notify(t("已取消收藏"));
                },
              }, glyph("trash", 14), t("取消收藏")),
              remoteMode ? null : h("button", { key: "show", className: "dfx-menu-item", onClick: function () { var item = sideMenu; setSideMenu(null); revealPath(item.id); } }, glyph("reveal", 14), t("在访达中显示")),
            ])) : null);
      };


      /** Drop an in-flight preview load; a late response must not win. */
      var cancelPreviewRequest = function () {
        previewSeqRef.current += 1;
        if (previewAbortRef.current) {
          try { previewAbortRef.current.abort(); } catch (error) {}
          previewAbortRef.current = null;
        }
      };
      var cancelDetailsRequest = function () {
        detailsSeqRef.current += 1;
        if (detailsAbortRef.current) {
          try { detailsAbortRef.current.abort(); } catch (error) {}
          detailsAbortRef.current = null;
        }
      };

      var changeView = useCallback(function (next) {
        if (VIEW_MODES.indexOf(next) === -1) return;
        remembered.view = next;
        storeView(next);
        setGroupFilter(null);
        setView(next);
      }, []);

      useEffect(function () {
        if (readPrefs().restoreView === false) return;
        storeSort(sort, sortDir);
      }, [sort, sortDir]);

      var load = useCallback(function (target, focusPath, direction, silent) {
        var seq = requestSeq.current + 1;
        requestSeq.current = seq;
        if (!silent && direction && animRef.current.enabled) {
          navSeqRef.current += 1;
          setNavMotion({ dir: direction, seq: navSeqRef.current });
        }
        if (!silent) setStatus("loading");
        setError(null);
        setErrorCode(null);
        setBlockedPath(null);
        setMenu(null);
        if (loadAbortRef.current) {
          try { loadAbortRef.current.abort(); } catch (error) {}
        }
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) loadAbortRef.current = controller;
        var timer = controller ? setTimeout(function () { controller.abort(); }, LIST_TIMEOUT_MS) : null;
        var done = function () {
          if (timer) clearTimeout(timer);
          if (loadAbortRef.current === controller) loadAbortRef.current = null;
        };
        apiGet("/list", target ? { path: target, meta: "0" } : { meta: "0" }, controller ? { signal: controller.signal } : undefined).then(function (result) {
          done();
          if (requestSeq.current !== seq) return;
          if (!result.ok) {
            var loadFailure = new Error(t((result.body && result.body.message) || "无法读取目录"));
            loadFailure.code = result.body && result.body.code;
            throw loadFailure;
          }
          remembered.listingAt = Date.now();
          if (silent) {
            var previous = listingRef.current;
            if (previous && previous.path === result.body.path && sameEntries(previous.entries, result.body.entries)) {
              setStatus("ready");
              return;
            }
          }
          cancelPreviewRequest();
          cancelDetailsRequest();
          remembered.listing = result.body;
          remembered.entryMeta = {};
          remembered.entryMetaPath = result.body.path;
          setListing(result.body);
          setEntryMeta({});
          mergedRowRef.current.clear();
          sortOrderRef.current = { listing: null, query: "", showHidden: false, sort: "", sortDir: "", entries: null };
          remembered.path = result.body.path;
          storeJson(LASTPATH_KEY, result.body.path);
          setGroupFilter(null);
          setStatus("ready");
          setGitMap(null);
          setGitInfo(null);
          var decorate = function () {
            var volumeNow = volumeRef.current;
            if (volumeNow.path !== result.body.path || Date.now() - volumeNow.at > 30000) {
              volumeNow.path = result.body.path;
              volumeNow.at = Date.now();
              apiGet("/volume", { path: result.body.path }).then(function (info) {
                if (requestSeq.current !== seq) return;
                setVolume(info.ok ? info.body : null);
              }).catch(function () { setVolume(null); });
            }
            apiGit(result.body.path).then(function (decorations) {
              if (requestSeq.current !== seq) return;
              if (!decorations.ok) return;
              setGitMap(decorations.body);
              setGitStatuses(decorations.body.statuses || {});
              setGitInfo({ repo: decorations.body.repo || null, branch: decorations.body.branch || null });
            }).catch(function () { /* a folder outside git simply has no badges */ });
          };
          // Let the rows paint before Git/volume settle and trigger more state.
          if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(function () { setTimeout(decorate, 0); });
          } else {
            setTimeout(decorate, 0);
          }
          var focus = focusPath
            ? result.body.entries.filter(function (entry) { return entry.path === focusPath; })[0] || null
            : null;
          var resolvedPaths = focus ? [focus.path] : [];
          var resolvedAnchor = focus ? focus.path : null;
          if (!focusPath && remembered.selectionPath) {
            var rememberedFocus = result.body.entries.filter(function (entry) { return entry.path === remembered.selectionPath; })[0] || null;
            if (rememberedFocus) {
              focus = rememberedFocus;
              resolvedPaths = (Array.isArray(remembered.selectionPaths) ? remembered.selectionPaths : []).filter(function (path) {
                return result.body.entries.some(function (entry) { return entry.path === path; });
              });
              if (resolvedPaths.indexOf(focus.path) === -1) resolvedPaths.push(focus.path);
              resolvedAnchor = remembered.anchorPath && resolvedPaths.indexOf(remembered.anchorPath) !== -1 ? remembered.anchorPath : focus.path;
            }
          }
          setDetails(null);
          setDetailsStatus("idle");
          setSelected(focus);
          setSelectedPaths(resolvedPaths);
          setAnchorPath(resolvedAnchor);
          setPaneEntry(focus || null);
          if (focus && focus.dir) detailsRef.current(focus);
          else if (focus) previewRef.current(focus);
          else { setPreview(null); setPreviewStatus("idle"); }
        }).catch(function (failure) {
          done();
          if (requestSeq.current !== seq) return;
          var message = failure && failure.name === "AbortError"
            ? t("读取目录超时，请检查路径或连接后重试")
            : String((failure && failure.message) || failure);
          setError(message);
          var outOfScope = failure && failure.code === "outside-access-scope";
          setErrorCode(outOfScope ? "outside-access-scope" : null);
          setBlockedPath(outOfScope ? (target || remembered.path || null) : null);
          setStatus("error");
        });
      }, []);

      // After enabling Enhanced on the host, retry the blocked folder once.
      useEffect(function () {
        if (prefs.accessMode !== "enhanced") {
          accessReloadRef.current = "";
          return;
        }
        if (errorCode !== "outside-access-scope" || !blockedPath) return;
        if (accessReloadRef.current === blockedPath) return;
        accessReloadRef.current = blockedPath;
        load(blockedPath, undefined, "neutral");
      }, [errorCode, prefs.accessMode, blockedPath]);

      /** If a load never settles, show an actionable error instead of a spinner forever. */
      useEffect(function () {
        if (status !== "loading") return undefined;
        var timer = setTimeout(function () {
          setError(t("读取目录超时，请检查路径或连接后重试"));
          setStatus("error");
        }, 20000);
        return function () { clearTimeout(timer); };
      }, [status]);

      /** Hydrate the metadata the basic listing skipped, in small batches. */
      useEffect(function () {
        if (!listing) return undefined;
        // Metadata survives a panel remount (remembered.entryMeta), so only
        // hydrate entries that are still missing it.
        var entries = listing.entries.filter(function (entry) { return !entry.meta && !entryMetaRef.current[entry.path]; });
        if (entries.length === 0) return undefined;
        var cancelled = false;
        var cursor = 0;
        var timer = null;
        var run = function () {
          if (cancelled || cursor >= entries.length) return;
          var batch = entries.slice(cursor, cursor + 160);
          cursor += batch.length;
          apiPost("/stat-batch", {}, { paths: batch.map(function (entry) { return entry.path; }) }).then(function (result) {
            if (cancelled || !result.ok) return;
            var rows = (result.body && result.body.entries) || [];
            if (rows.length > 0) {
              var commit = function () {
                setEntryMeta(function (current) {
                  var next = Object.assign({}, current);
                  rows.forEach(function (row) { next[row.path] = row; });
                  remembered.entryMeta = next;
                  remembered.entryMetaPath = listing.path;
                  entryMetaRef.current = next;
                  return next;
                });
              };
              // Metadata is non-urgent: let typing/selection render first.
              if (typeof React.startTransition === "function") React.startTransition(commit);
              else commit();
            }
            if (cursor < entries.length) timer = setTimeout(run, 0);
          }, function () { if (!cancelled) timer = setTimeout(run, 120); });
        };
        timer = setTimeout(run, 0);
        return function () { cancelled = true; if (timer) clearTimeout(timer); };
      }, [listing]);

      useEffect(function () {
        var handler = function (path, focus) { load(path, focus, "in"); };
        externalOpenRef.current = handler;
        return function () {
          if (externalOpenRef.current === handler) externalOpenRef.current = null;
        };
      }, [load]);

      var homePathRef = useRef("");
      var homeJumpedRef = useRef(false);

      useEffect(function () {
        if (pendingExternalOpen) {
          var pending = pendingExternalOpen;
          pendingExternalOpen = null;
          load(pending.path, pending.focus, "in");
          return;
        }
        var prefs = readPrefs();
        var startLocation = prefs.startLocation || "home";
        var target = null;
        if (startLocation === "home") target = homePathRef.current || null;
        else if (startLocation === "workspace") target = currentWorkspacePath() || homePathRef.current || null;
        else target = remembered.path || readStoredJson(LASTPATH_KEY, null);
        if (remembered.listing && remembered.listing.path === target) {
          // While we are still inside the short freshness window the cached
          // listing is enough; the watcher will wake and refresh it soon.
          if (Date.now() - (remembered.listingAt || 0) < 2500) return;
          // Paint the cached listing first, then refresh quietly.
          load(target, undefined, "neutral", true);
          return;
        }
        load(target);
      }, [load]);

      // read the manifest once so the status bar can show the DSH version
      // without waiting for the user to open About.
      useEffect(function () {
        if (about) return undefined;
        var alive = true;
        apiGet("/meta").then(function (result) {
          if (alive && result.ok) setAbout(result.body);
        }).catch(function () { /* version chip simply stays hidden */ });
        return function () { alive = false; };
      }, []);

      // the workspace chip shows the workspace the folder belongs to, so the
      // list is read once on mount and refreshed whenever the switcher opens
      useEffect(function () { setWsItems(readWorkspaces(workspacesRef.current)); }, []);

      useEffect(function () {
        if (!notice) return undefined;
        var timer = setTimeout(function () { setNotice(null); }, 2400);
        return function () { clearTimeout(timer); };
      }, [notice]);

      // Dismiss the context menu on any click, scroll, resize or Escape outside it.
      useEffect(function () {
        if (!menu) return undefined;
        // A press inside the menu belongs to the menu; anything else dismisses it.
        var close = function (event) {
          var target = event && event.target;
          if (target && target.closest && target.closest(".dfx-menu")) return;
          setMenu(null);
        };
        var onKey = function (event) { if (event.key === "Escape") setMenu(null); };
        window.addEventListener("mousedown", close);
        window.addEventListener("keydown", onKey);
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        return function () {
          window.removeEventListener("mousedown", close);
          window.removeEventListener("keydown", onKey);
          window.removeEventListener("scroll", close, true);
          window.removeEventListener("resize", close);
        };
      }, [menu]);

      useEffect(function () {
        setJsonOpen({});
        setJsonRaw(false);
      }, [preview && preview.entry ? preview.entry.path : null]);

      var openPreview = useCallback(function (entry) {
        cancelPreviewRequest();
        var seq = previewSeqRef.current;
        if (!entry || entry.dir) {
          setPreview(null);
          setPreviewStatus("idle");
          return;
        }
        var kind = previewKindOf(entry);
        setPreviewStale(false);
        setActiveSheet(0);
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) previewAbortRef.current = controller;
        var still = function () { return previewSeqRef.current === seq; };
        var fail = function (failure) {
          if (!still() || (failure && failure.name === "AbortError")) return;
          setPreview({
            entry: entry,
            error: String((failure && failure.message) || failure),
            code: (failure && failure.code) || null,
          });
          setPreviewStatus("error");
        };
        var ask = function (route) {
          return apiGet(route, { path: entry.path }, controller ? { signal: controller.signal } : undefined);
        };
        if (kind === "doc") {
          setPreviewStatus("loading");
          setPreview(null);
          ask("/document").then(function (result) {
            if (!still()) return;
            if (!result.ok) throw previewError(result, "无法读取文件");
            setPreview({
              entry: entry,
              kind: kind,
              doc: result.body,
              body: { kind: kind, size: entry.size, mtime: entry.mtime, mime: null },
            });
            setPreviewStatus("ready");
          }).catch(fail);
          return;
        }
        if (kind === "sheet") {
          setPreviewStatus("loading");
          setPreview(null);
          ask("/sheet").then(function (result) {
            if (!still()) return;
            if (!result.ok) throw previewError(result, "无法读取文件");
            setPreview({
              entry: entry,
              kind: kind,
              sheet: result.body,
              body: { kind: kind, size: entry.size, mtime: entry.mtime, mime: null },
            });
            setPreviewStatus("ready");
          }).catch(fail);
          return;
        }
        // Images, PDFs, media and HTML are streamed from /raw; only text-like
        // kinds need a request up front.
        if (!TEXT_PREVIEW_KINDS[kind]) {
          setPreviewStatus("ready");
          setPreview({ entry: entry, kind: kind, body: { kind: kind, size: entry.size, mtime: entry.mtime, mime: null } });
          if (RAW_PREVIEW_KINDS[kind]) {
            // Media elements fetch /raw themselves and cannot read the host's
            // error code; check access so an out-of-scope file shows the guide.
            ask("/stat").then(function (result) {
              if (!still()) return;
              if (!result.ok) throw previewError(result, "无法读取文件");
            }).catch(fail);
          }
          return;
        }
        var cacheKey = previewCacheKey(entry);
        var cached = PREVIEW_TEXT_CACHE.get(cacheKey);
        if (cached) {
          setPreview({ entry: entry, kind: kind, body: cached });
          setPreviewStatus("ready");
          return;
        }
        setPreviewStatus("loading");
        setPreview(null);
        ask("/read").then(function (result) {
          if (!still()) return;
          if (!result.ok) throw previewError(result, "无法读取文件");
          // The host sniffs the bytes, so it says "text" for markdown and CSV too;
          // the renderer the client picked is the one that matters. Binary /
          // oversized payloads keep their kind so the pane can say "unsupported".
          var payloadKind = result.body && result.body.kind;
          var effectiveKind = payloadKind === "binary" || payloadKind === "too-large" ? payloadKind : kind;
          if (effectiveKind === kind) rememberPreview(cacheKey, result.body);
          setPreview({ entry: entry, kind: effectiveKind, body: result.body });
          setPreviewStatus("ready");
        }).catch(fail);
      }, []);
      previewRef.current = openPreview;

      // After enabling Enhanced on the host, retry the blocked file preview once.
      useEffect(function () {
        if (prefs.accessMode !== "enhanced") {
          previewAccessReloadRef.current = "";
          return;
        }
        if (!preview || preview.code !== "outside-access-scope" || !preview.entry) return;
        var key = preview.entry.path;
        if (previewAccessReloadRef.current === key) return;
        previewAccessReloadRef.current = key;
        openPreview(preview.entry);
      }, [preview, prefs.accessMode, openPreview]);

      var openDetails = useCallback(function (entry) {
        cancelDetailsRequest();
        var seq = detailsSeqRef.current;
        if (!entry) { setDetails(null); setDetailsStatus("idle"); return; }
        var cacheKey = entry.path + ":" + String(entry.mtime || 0) + ":" + String(entry.size || 0);
        var cached = DETAILS_CACHE.get(cacheKey);
        if (cached && Date.now() - cached.at < 30000) {
          setDetails({ entry: entry, body: cached.body });
          setDetailsStatus("ready");
          return;
        }
        setDetailsStatus("loading");
        setDetails(null);
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        if (controller) detailsAbortRef.current = controller;
        apiGet("/stat", { path: entry.path }, controller ? { signal: controller.signal } : undefined).then(function (result) {
          if (detailsSeqRef.current !== seq) return;
          if (!result.ok) throw new Error(t((result.body && result.body.message) || "无法读取详情"));
          if (DETAILS_CACHE.size >= 60) {
            var oldest = DETAILS_CACHE.keys().next();
            if (!oldest.done) DETAILS_CACHE.delete(oldest.value);
          }
          DETAILS_CACHE.set(cacheKey, { body: result.body, at: Date.now() });
          setDetails({ entry: entry, body: result.body });
          setDetailsStatus("ready");
        }).catch(function (failure) {
          if (detailsSeqRef.current !== seq || (failure && failure.name === "AbortError")) return;
          setDetails({ entry: entry, error: String((failure && failure.message) || failure) });
          setDetailsStatus("error");
        });
      }, []);
      detailsRef.current = openDetails;
      useEffect(function () {
        return function () {
          requestSeq.current += 1;
          if (loadAbortRef.current) { try { loadAbortRef.current.abort(); } catch (error) {} }
          cancelPreviewRequest();
          cancelDetailsRequest();
        };
      }, []);

      /** Open the details pane for one entry and remember the choice. */
      var openInfo = useCallback(function (entry) {
        if (!entry) return;
        setPaneEntry(entry);
        setPaneBoth(true, "preview");
        openDetails(entry);
        openPreview(entry);
      }, [openDetails, openPreview]);

      /** Fill the unified right pane: preview and attributes always travel together. */
      var fillPane = useCallback(function (entry) {
        setPaneEntry(entry || null);
        if (!entry) {
          openPreview(null);
          openDetails(null);
          return;
        }
        openDetails(entry);
        openPreview(entry);
      }, [openDetails, openPreview]);

      /** Select one entry, replacing the selection. */
      var selectEntry = useCallback(function (entry) {
        setSelected(entry);
        setSelectedPaths(entry ? [entry.path] : []);
        setAnchorPath(entry ? entry.path : null);
        if (prefs.pointPreview !== false) fillPane(entry);
      }, [fillPane, prefs.pointPreview]);

      /**
       * The workspace the current folder lives in, deepest match first.
       * @returns {object|null} workspace row
       */
      function currentWorkspace() {
        var path = listing && listing.path;
        if (typeof path !== "string") return null;
        var best = null;
        wsItems.forEach(function (workspace) {
          var prefix = workspace.path.replace(/[\\/]+$/, "");
          if (prefix === "") return;
          if (path === prefix || path.indexOf(prefix + "/") === 0 || path.indexOf(prefix + "\\") === 0) {
            if (!best || prefix.length > best.path.length) best = workspace;
          }
        });
        return best;
      }

      /** The entries the bulk actions apply to. */
      function selectionEntries() {
        var paths = selectedPaths.length > 0 ? selectedPaths : (selected ? [selected.path] : []);
        return rows.filter(function (row) { return paths.indexOf(row.path) !== -1; });
      }

      /** Select every visible row. */
      function selectAllRows() {
        var paths = rows.map(function (row) { return row.path; });
        setSelectedPaths(paths);
        setPopup(null);
        if (!selected && rows.length > 0) {
          setSelected(rows[0]);
          fillPane(rows[0]);
        }
      }

      /** Drop the whole selection. */
      function clearSelection() {
        setPaneEntry(null);
        setSelectedPaths([]);
        setAnchorPath(null);
        setSelected(null);
        openPreview(null);
        openDetails(null);
        setPopup(null);
      }

      /** Select the rows that are not selected yet. */
      function invertSelection() {
        var next = rows.filter(function (row) { return selectedPaths.indexOf(row.path) === -1; });
        setPopup(null);
        if (next.length === 0) { clearSelection(); return; }
        setSelectedPaths(next.map(function (row) { return row.path; }));
        setSelected(next[0]);
        fillPane(next[0]);
      }

      /** Apply a row click, honouring Cmd/Ctrl (toggle) and Shift (range). */
      function applyClick(entry, event) {
        if (!entry) return;
        var meta = !!(event && (event.metaKey || event.ctrlKey));
        var shift = !!(event && event.shiftKey);
        if (shift && anchorPath) {
          var order = rows.map(function (row) { return row.path; });
          var from = order.indexOf(anchorPath);
          var to = order.indexOf(entry.path);
          if (from !== -1 && to !== -1) {
            var slice = from <= to ? order.slice(from, to + 1) : order.slice(to, from + 1);
            setSelectedPaths(slice);
            setSelected(entry);
            fillPane(entry);
            return;
          }
        }
        if (meta) {
          setSelected(entry);
          setAnchorPath(entry.path);
          setSelectedPaths(function (current) {
            return current.indexOf(entry.path) === -1
              ? current.concat([entry.path])
              : current.filter(function (path) { return path !== entry.path; });
          });
          fillPane(entry);
          return;
        }
        selectEntry(entry);
      }

      var openEntry = useCallback(function (entry, event) {
        if (!entry) return;
        if (entry.dir) {
          // A fast double-click can deliver a second dblclick after the listing
          // has already changed under the pointer, which opens a folder two
          // levels down. Two guards keep that from happening while deliberate
          // navigation stays instant:
          //   * another folder within 300 ms of the previous open — always a
          //     repeat of the same gesture, wherever the pointer is;
          //   * another folder within 900 ms at (nearly) the same spot — the
          //     listing moved under a pointer that never moved.
          var now = Date.now();
          var guard = openGuardRef.current;
          var x = event && typeof event.clientX === "number" ? event.clientX : -1;
          var y = event && typeof event.clientY === "number" ? event.clientY : -1;
          var other = Boolean(guard.path) && guard.path !== entry.path;
          var sameSpot = x >= 0 && y >= 0 && guard.x >= 0 && guard.y >= 0
            && Math.abs(x - guard.x) < 12 && Math.abs(y - guard.y) < 12;
          if (other && (now - guard.at < 300 || (sameSpot && now - guard.at < 900))) return;
          openGuardRef.current = { at: now, x: x, y: y, path: entry.path };
          load(entry.path, undefined, "in");
          return;
        }
        setPaneBoth(true, "preview");
        fillPane(entry);
      }, [load, fillPane]);

      var mutate = useCallback(function (options) {
        setBusy(true);
        setMenu(null);
        apiPost(options.route, options.params || {}, options.body).then(function (result) {
          setBusy(false);
          if (!result.ok) {
            notify(t((result.body && result.body.message) || "操作失败"), "error");
            return;
          }
          var current = listingRef.current;
          var produced = result.body && typeof result.body.path === "string" ? result.body.path : null;
          var focus = produced && current && parentOf(produced) === current.path ? produced : null;
          if (options.onDone) options.onDone(result.body);
          notify(options.success, "info");
          load(current ? current.path : null, focus, "neutral");
        }, function (failure) {
          setBusy(false);
          notify(String((failure && failure.message) || failure), "error");
        });
      }, [load, notify]);

      loadRef.current = load;

      /**
       * Re-read git decorations without touching the listing. The interval
       * adapts to how long a status call took: a big repository polls rarely.
       * @param {string} target - folder being listed
       * @returns {void}
       */
      var refreshGit = function (target) {
        var state = gitWatchRef.current;
        if (!target || state.busy) return;
        state.busy = true;
        var started = Date.now();
        apiGit(target).then(function (result) {
          state.busy = false;
          state.at = Date.now();
          var cost = state.at - started;
          state.interval = cost < 100 ? 5000 : cost < 500 ? 15000 : 60000;
          if (!result.ok) return;
          if (!result.body || !result.body.repo) state.interval = 60000;
          if (prefs.gitBadge === false) state.interval = Math.max(state.interval, 30000);
          setGitMap(result.body);
          setGitStatuses(result.body.statuses || {});
          setGitInfo({ repo: result.body.repo || null, branch: result.body.branch || null });
        }, function () { state.busy = false; });
      };
      refreshGitRef.current = refreshGit;

      /** Run the host search when the query asks for more than this folder. */
      useEffect(function () {
        var needle = query.trim();
        var deep = searchDeep || searchMode === "content";
        if (!needle || !deep || !listing) {
          setSearchResult(null);
          setSearchBusy(false);
          setSearchTiming(null);
          return undefined;
        }
        var folder = listing.path;
        var controller = typeof AbortController === "function" ? new AbortController() : null;
        var timer = setTimeout(function () {
          setSearchBusy(true);
          var started = Date.now();
          apiGet("/search", {
            path: folder,
            query: needle,
            mode: searchMode,
            hidden: showHidden ? "1" : "0",
          }, controller ? { signal: controller.signal } : undefined).then(function (result) {
            if (controller && controller.signal.aborted) return;
            setSearchBusy(false);
            var spent = Date.now() - started;
            if (result.ok) {
              setSearchResult(result.body);
              setSearchTiming({ hits: (result.body.hits || []).length, ms: spent, error: !!result.body.error });
            } else {
              setSearchResult({ hits: [], error: (result.body && result.body.message) || t("搜索失败") });
              setSearchTiming({ hits: 0, ms: spent, error: true });
            }
          }, function (failure) {
            if (failure && failure.name === "AbortError") return;
            setSearchBusy(false);
            setSearchResult({ hits: [], error: String((failure && failure.message) || failure) });
          });
        }, 260);
        return function () {
          clearTimeout(timer);
          if (controller) controller.abort();
        };
      }, [query, searchDeep, searchMode, showHidden, listing && listing.path]);

      /** A new query / scope is a new state: drop stale selection and its preview. */
      useEffect(function () {
        if (query.trim()) clearSelection();
      }, [query, searchDeep, searchMode]);

      /** Re-baseline the watcher whenever the folder or the previewed file changes. */
      useEffect(function () {
        watchRef.current = { dir: null, preview: null, busy: false };
      }, [listing && listing.path, preview && preview.entry ? preview.entry.path : null]);

      /** Poll a cheap fingerprint so files an agent writes show up on their own. */
      useEffect(function () {
        var stopped = false;
        var timer = null;
        var refreshTimer = null;
        var idle = 0;
        var suspended = false;
        var schedule = function (delay) {
          if (stopped) return;
          if (timer) clearTimeout(timer);
          timer = setTimeout(tick, delay);
        };
        var tick = function () {
          if (stopped) return;
          if (suspended || (typeof document !== "undefined" && document.visibilityState === "hidden")) { schedule(7000); return; }
          var current = listingRef.current;
          if (!current || watchRef.current.busy) { schedule(2500); return; }
          var previewPath = previewPathRef.current;
          watchRef.current.busy = true;
          apiGet("/watch", { path: current.path, preview: previewPath }).then(function (result) {
            watchRef.current.busy = false;
            if (stopped) return;
            if (!result.ok || !result.body) { schedule(3000); return; }
            var body = result.body;
            var last = watchRef.current;
            var listingChanged = last.dir !== null && body.dir !== last.dir;
            last.dir = body.dir;
            if (previewPath) {
              if (last.preview !== null && body.preview !== last.preview) setPreviewStale(true);
              last.preview = body.preview;
            } else {
              last.preview = null;
            }
            var gitState = gitWatchRef.current;
            if (body.git && body.git !== gitState.stamp) {
              gitState.stamp = body.git;
              if (refreshGitRef.current) refreshGitRef.current(current.path);
            } else if (Date.now() - gitState.at > gitState.interval) {
              if (refreshGitRef.current) refreshGitRef.current(current.path);
            }
            var live = listingRef.current;
            if (listingChanged && loadRef.current && live && live.path === current.path) {
              // Coalesce bursts of writes into one reload.
              if (refreshTimer) clearTimeout(refreshTimer);
              refreshTimer = setTimeout(function () {
                refreshTimer = null;
                if (stopped) return;
                var nowLive = listingRef.current;
                if (!nowLive || nowLive.path !== current.path) return;
                var keep = selectionRef.current ? selectionRef.current.path : null;
                loadRef.current(current.path, keep, "neutral", true);
              }, 350);
            }
            idle = listingChanged ? 0 : idle + 1;
            schedule(listingChanged ? 1400 : Math.min(6000, 1800 + idle * 500));
          }, function () {
            watchRef.current.busy = false;
            if (!stopped) schedule(3500);
          });
        };
        // A DSH panel switch can leave this component mounted but display:none.
        // In that case document.visibilityState stays visible; use intersection
        // with the viewport to stop the background /watch polling as well.
        var observer = null;
        if (typeof IntersectionObserver === "function" && rootRef.current) {
          observer = new IntersectionObserver(function (entries) {
            var entry = entries[entries.length - 1];
            var nextSuspended = !(entry && entry.isIntersecting);
            if (nextSuspended === suspended) return;
            suspended = nextSuspended;
            if (!suspended) schedule(0);
          }, { threshold: 0 });
          try { observer.observe(rootRef.current); } catch (error) { /* unsupported options */ }
        }
        var onVisibility = function () { if (!document.hidden) schedule(0); };
        if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
        schedule(900);
        return function () {
          stopped = true;
          if (timer) clearTimeout(timer);
          if (refreshTimer) clearTimeout(refreshTimer);
          if (observer) { try { observer.disconnect(); } catch (error) {} }
          if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
        };
      }, []);

      selectionRef.current = selected;

      /** Focus the Quick Look overlay while it is open, so keys reach it. */
      useEffect(function () {
        if (!quickLook) return;
        var node = quickRef.current;
        if (node && node.focus) {
          try { node.focus(); } catch (error) { /* focus is best effort */ }
        }
      }, [quickLook]);

      /** Load the Quick Look payload for the entry on screen. */
      useEffect(function () {
        if (!quickLook) { setQuickData(null); return undefined; }
        var alive = true;
        var kind = previewKindOf(quickLook);
        if (!TEXT_PREVIEW_KINDS[kind]) {
          setQuickData({ kind: kind });
          if (RAW_PREVIEW_KINDS[kind]) {
            apiGet("/stat", { path: quickLook.path }).then(function (result) {
              if (!alive || result.ok) return;
              setQuickData({ kind: kind, error: (result.body && result.body.message) || t("无法读取文件"), code: (result.body && result.body.code) || null });
            }, function (failure) {
              if (alive) setQuickData({ kind: kind, error: String((failure && failure.message) || failure), code: (failure && failure.code) || null });
            });
          }
          return function () { alive = false; };
        }
        setQuickData({ kind: kind, loading: true });
        apiGet("/read", { path: quickLook.path }).then(function (result) {
          if (!alive) return;
          if (!result.ok) setQuickData({ kind: kind, error: (result.body && result.body.message) || t("无法读取文件"), code: (result.body && result.body.code) || null });
          else setQuickData({ kind: kind, body: result.body });
        }, function (failure) {
          if (alive) setQuickData({ kind: kind, error: String((failure && failure.message) || failure) });
        });
        return function () { alive = false; };
      }, [quickLook]);

      /** Move dragged rows into a folder; the caller has already ended the drag. */
      var moveInto = function (targetDir, rows) {
        var sources = (rows || []).filter(function (row) {
          return row && row.path && row.path !== targetDir && targetDir.indexOf(row.path + "/") !== 0;
        }).map(function (row) { return row.path; });
        if (sources.length === 0) return;
        mutate({
          route: "/transfer",
          body: { sources: sources, target: targetDir, mode: "move" },
          success: tf("已移动 {n} 项", { n: String(sources.length) }),
        });
      };

      /** Drop a dragged row onto a folder row to move it there. */
      var dirDrop = function (entry) {
        if (!entry || !entry.dir) return {};
        var blocked = dragEntries && dragEntries.some(function (row) {
          return row.path === entry.path || entry.path.indexOf(row.path + "/") === 0;
        });
        return {
          onDragOver: function (event) {
            if (!dragEntries || dragEntries.length === 0 || blocked || !event || !event.dataTransfer) return;
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = "move";
            setDropTarget(entry.path);
          },
          onDragLeave: function () {
            setDropTarget(function (previous) { return previous === entry.path ? null : previous; });
          },
          onDrop: function (event) {
            if (!dragEntries || dragEntries.length === 0 || blocked || !event) return;
            event.preventDefault();
            event.stopPropagation();
            var rows = dragEntries;
            setDropTarget(null);
            endDrag();
            moveInto(entry.path, rows);
          },
        };
      };

      /** Jump from one search result to the item it names. */
      var openSearchHit = function (hit) {
        if (!hit) return;
        if (hit.dir) { load(hit.path, null, "in"); return; }
        load(hit.parent, hit.path, "neutral");
        let open = { path: hit.path, name: hit.name, dir: false, size: hit.size, mtime: hit.mtime };
        openPreview(open);
      };

      /** Close Quick Look and show one entry in the right preview pane. */
      var showRightPreview = function (entry) {
        setQuickLook(null);
        if (!entry || entry.dir) return;
        setPaneBoth(true, "preview");
        setPaneEntry(entry);
        setSelected(entry);
        setSelectedPaths([entry.path]);
        openPreview(entry);
      };

      /** The Quick Look overlay body for whatever was loaded. */
      var quickLookBody = function () {
        if (!quickLook) return null;
        if (!quickData) return h("div", { className: "dfx-empty" }, t("正在加载…"));
        if (quickData.error) {
          if (quickData.code === "outside-access-scope") {
            return accessScopeGuide({
              title: "此文件不在默认访问范围内",
              desc: "默认可以访问主目录、DSH 已登记的工作区和回收站。要打开它，请开启增强访问。",
              hint: "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后可重新预览此文件。",
              onSettings: function () { setQuickLook(null); setDialog({ kind: "options", tab: "startup", focusAccess: true }); },
              onHome: function () { setQuickLook(null); load(null, undefined, "out"); },
            });
          }
          return h("div", { className: "dfx-notice dfx-notice--error" }, tf("无法预览：{reason}", { reason: quickData.error }));
        }
        var kind = quickData.kind;
        var raw = API + "/raw?path=" + encodeURIComponent(quickLook.path);
        if (/\.(doc|xls|ppt|wps|et|dps|rtf)$/i.test(quickLook.name)) {
          return h("div", { className: "dfx-quick-note" },
            h("p", null, t("旧版 Office 格式在快速预览中无法完整显示。")),
            h("button", {
              type: "button",
              className: "dfx-pill dfx-pill--primary",
              onClick: function () { showRightPreview(quickLook); },
            }, t("打开右侧预览")));
        }
        if (kind === "image") return h("img", { className: "dfx-quick-image", src: raw, alt: quickLook.name });
        if (kind === "pdf") return h("iframe", { className: "dfx-quick-frame", src: raw, title: quickLook.name });
        if (kind === "audio") return h("audio", { className: "dfx-quick-media", src: raw, controls: true, autoPlay: true });
        if (kind === "video") return h("video", { className: "dfx-quick-media", src: raw, controls: true, autoPlay: true });
        if (kind === "sheet" || kind === "doc") {
          return h("div", { className: "dfx-quick-note" },
            h("p", null, t("表格与文档在右侧预览中打开更清楚。")),
            h("button", {
              type: "button",
              className: "dfx-pill dfx-pill--primary",
              onClick: function () { showRightPreview(quickLook); },
            }, t("打开右侧预览")));
        }
        if (!quickData.body) {
          if (quickData.loading) return h("div", { className: "dfx-empty" }, t("正在加载…"));
          return h("div", { className: "dfx-empty" }, t("这个条目没有可预览的内容"));
        }
        var payload = quickData.body;
        if (kind === "markdown") return h("div", { className: "dfx-md dfx-quick-scroll" }, renderMarkdown(payload.text, h, parentOf(quickLook.path)));
        if (kind === "json") return h("div", { className: "dfx-quick-scroll" }, jsonPane(payload.text));
        if (kind === "csv") {
          var tableRows = parseDelimited(payload.text, /\.tsv$/i.test(quickLook.name) ? "	" : ",");
          return h("div", { className: "dfx-quick-scroll" }, h("div", { className: "dfx-tablewrap" }, h("table", { className: "dfx-table" },
            h("tbody", null, tableRows.slice(0, 200).map(function (cells, rowIndex) {
              return h("tr", { key: "r" + rowIndex }, cells.map(function (cell, cellIndex) {
                return rowIndex === 0
                  ? h("th", { key: "c" + cellIndex }, cell)
                  : h("td", { key: "c" + cellIndex }, cell);
              }));
            })))));
        }
        return h("pre", { className: "dfx-pre dfx-quick-scroll" }, payload.text);
      };

      /** Hide the keyboard hint pair for good. */
      var dismissHints = function () {
        setHintsOn(false);
        storeJson("dsh-file-explorer:hints", false);
      };

      var copyText = useCallback(function (text, success) {
        var write = navigator.clipboard && navigator.clipboard.writeText
          ? navigator.clipboard.writeText(text)
          : Promise.reject(new Error(t("剪贴板不可用")));
        write.then(function () { notify(success, "info"); }, function () { notify(t("复制失败"), "error"); });
      }, [notify]);

      /** Put the whole selection on the panel clipboard. */
      function clipboardFromSelection(mode) {
        var entries = selectionEntries();
        if (entries.length === 0) { notify(t("先选择文件或文件夹"), "error"); return; }
        var next = { paths: entries.map(function (entry) { return entry.path; }), mode: mode, from: listing ? listing.path : null };
        remembered.clipboard = next;
        setClipboard(next);
        notify(tf(mode === "cut" ? "已剪切 {n} 项" : "已拷贝 {n} 项", { n: entries.length }), "info");
      }

      /** POST that rejects unless the host answers ok. */
      function postOk(route, params, body) {
        return apiPost(route, params, body).then(function (result) {
          if (!result.ok) throw new Error(t((result.body && result.body.message) || "请求失败"));
          return result.body;
        });
      }

      /** Remember one reversible step so 撤销 can replay it. */
      function pushUndo(step) {
        setUndoStack(function (current) { return [step].concat(current).slice(0, 20); });
      }

      /** Undo the most recent reversible step. */
      function runUndo() {
        var step = undoStack[0];
        setPopup(null);
        if (!step) return;
        setUndoStack(function (current) { return current.slice(1); });
        setBusy(true);
        Promise.resolve().then(step.run).then(function () {
          setBusy(false);
          notify(tf("已撤销：{label}", { label: step.label }), "info");
          var current = listingRef.current;
          load(current ? current.path : null, undefined, "neutral");
        }, function (failure) {
          setBusy(false);
          notify(tf("撤销失败：{reason}", { reason: String((failure && failure.message) || failure) }), "error");
        });
      }

      /** Put the selected trash entries back where they came from. */
      function restoreSelection(entry) {
        var entries = null;
        if (entry && selectedPaths.indexOf(entry.path) !== -1) entries = selectionEntries();
        if (!entries || entries.length === 0) entries = entry ? [entry] : [];
        if (entries.length === 0) { notify(t("先选择要还原的条目"), "error"); return; }
        var paths = entries.map(function (item) { return item.path; });
        setBusy(true);
        postOk("/restore", {}, { paths: paths }).then(function (body) {
          setBusy(false);
          var rows = body && Array.isArray(body.results) ? body.results : [];
          var done = rows.filter(function (row) { return !row.error; }).length;
          notify(tf("已还原 {n} 项", { n: String(done) }), "info");
          var current = listingRef.current;
          load(current ? current.path : null, undefined, "neutral");
        }, function (failure) {
          setBusy(false);
          notify(tf("还原失败：{reason}", { reason: String((failure && failure.message) || failure) }), "error");
        });
      }

      /** Ask, then move the selection to the Trash. */
      function askDeleteSelection() {
        var entries = selectionEntries();
        if (entries.length === 0) { notify(t("先选择文件或文件夹"), error); return; }
        var remote = !!remoteMode;
        setDialog({
          kind: "confirm", title: t("移到废纸篓"), danger: true, confirmLabel: t("移到废纸篓"),
          message: entries.length === 1
            ? (remote
              ? tf("“{name}”将移到远端主机的废纸篓，可从远端回收站找回。", { name: entries[0].name })
              : tf("“{name}”将被移到废纸篓，可以从废纸篓找回。", { name: entries[0].name }))
            : (remote
              ? tf("选中的 {n} 项将移到远端主机的废纸篓，可从远端回收站找回。", { n: entries.length })
              : tf("选中的 {n} 项将被移到废纸篓，可以从废纸篓找回。", { n: entries.length })),
          onConfirm: function () { moveSelectionToTrash(entries); },
        });
      }

      /** Move several entries to the Trash and remember how to restore them. */
      function moveSelectionToTrash(entries) {
        setBusy(true);
        var moved = [];
        var chain = Promise.resolve();
        entries.forEach(function (entry) {
          chain = chain.then(function () {
            return postOk("/trash", { path: entry.path }).then(function (body) {
              moved.push({ from: body.from || entry.path, to: body.path });
            });
          });
        });
        chain.then(function () {
          setBusy(false);
          if (moved.length > 0) {
            pushUndo({
              label: tf("删除 {n} 项", { n: moved.length }),
              run: function () {
                return Promise.all(moved.map(function (item) {
                  return postOk("/transfer", {}, { sources: [item.to], target: parentOf(item.from), mode: "move" });
                }));
              },
            });
            notify(t("已移到废纸篓"), "info");
          }
          var current = listingRef.current;
          load(current ? current.path : null, undefined, "neutral");
        }, function (failure) {
          setBusy(false);
          notify(String((failure && failure.message) || failure), "error");
        });
      }

      /** Ask, then delete the selection for good (no trash). */
      // Desktop-bound actions (reveal, open with an app, trash) only make sense
      // when the browser is on the host machine; ask once and hide them otherwise.
      useEffect(function () {
        var alive = true;
        apiGet("/env").then(function (result) {
          if (!alive || !result.ok || !result.body) return;
          var env = result.body;
          var remote = env.local === false;
          if (!remote && env.platform) {
            var hostOs = env.platform === "darwin" ? "mac" : env.platform === "win32" ? "win" : env.platform === "linux" ? "linux" : "";
            var ua = "";
            try { ua = String((navigator && (navigator.platform || navigator.userAgent)) || "").toLowerCase(); } catch (error) { ua = ""; }
            var browserOs = ua.indexOf("mac") !== -1 ? "mac" : ua.indexOf("win") !== -1 ? "win" : ua.indexOf("linux") !== -1 ? "linux" : "";
            // an ssh tunnel keeps the loopback host but crosses the OS boundary
            if (hostOs && browserOs && hostOs !== browserOs) remote = true;
          }
          setRemoteMode(remote);
        }).catch(function () { /* keep the desktop actions when unsure */ });
        return function () { alive = false; };
      }, []);

      var revealPath = useCallback(function (target) {
        apiPost("/reveal", { path: target }).then(function (result) {
          if (!result.ok) { notify(t((result.body && result.body.message) || "无法显示"), "error"); return; }
          if (result.body && result.body.ok) notify(t("已在访达中显示"), "info");
          else notify(t("此平台不支持显示"), "error");
        }, function () { notify(t("无法在访达中显示"), "error"); });
      }, [notify]);

      var openWithApp = useCallback(function (target) {
        apiPost("/open", { path: target }).then(function (result) {
          if (!result.ok) notify(t((result.body && result.body.message) || "无法打开"), "error");
        }, function () { notify(t("无法打开"), "error"); });
      }, [notify]);

      /**
       * Zip one or more paths beside themselves, then refresh.
       * @param {string[]} sources - absolute paths
       * @returns {void}
       */
      function archivePaths(sources) {
        if (!sources || sources.length === 0) return;
        setBusy(true);
        apiArchive(sources).then(function (result) {
          setBusy(false);
          if (!result.ok) { notify(t((result.body && result.body.message) || "压缩失败"), "error"); return; }
          notify(tf("已生成 {name}", { name: result.body.name }), "info");
          var current = listingRef.current;
          load(current ? current.path : null, result.body.path, "neutral");
        }, function () { setBusy(false); notify(t("压缩失败"), "error"); });
      }

      /**
       * Unpack a .zip beside itself, then refresh.
       * @param {object} entry - archive entry
       * @returns {void}
       */
      function extractArchive(entry) {
        setBusy(true);
        apiExtract(entry.path).then(function (result) {
          setBusy(false);
          if (!result.ok) { notify(t((result.body && result.body.message) || "解压失败"), "error"); return; }
          notify(tf("已解压 {count} 个文件", { count: result.body.files }), "info");
          var current = listingRef.current;
          load(current ? current.path : null, result.body.path, "neutral");
        }, function () { setBusy(false); notify(t("解压失败"), "error"); });
      }

      /**
       * Push a set of browser files into the folder on screen.
       * @param {FileList | File[]} files - chosen files
       * @returns {void}
       */
      function uploadFiles(files) {
        var list = Array.prototype.slice.call(files || []);
        var current = listingRef.current;
        if (list.length === 0 || !current) return;
        setBusy(true);
        var done = 0;
        var failed = 0;
        var step = function () {
          if (done + failed < list.length) return;
          setBusy(false);
          setUpload(null);
          if (failed === 0) notify(tf("已上传 {count} 个文件", { count: done }), "info");
          else notify(tf("上传完成：{done} 个成功，{failed} 个失败", { done: done, failed: failed }), failed === list.length ? "error" : "info");
          load(current.path, undefined, "neutral");
        };
        list.forEach(function (file) {
          setUpload({ name: file.name, loaded: 0, total: file.size });
          apiUpload(current.path, file, function (loaded, total) { setUpload({ name: file.name, loaded: loaded, total: total }); })
            .then(function (result) {
              if (result.ok) done += 1;
              else failed += 1;
              step();
            }, function () { failed += 1; step(); });
        });
      }

      var paste = useCallback(function () {
        var clip = remembered.clipboard;
        var current = listingRef.current;
        if (!clip || !clip.paths || clip.paths.length === 0 || !current) {
          notify(t("剪贴板是空的"), "error");
          return;
        }
        var mode = clip.mode === "cut" ? "move" : "copy";
        mutate({
          route: "/transfer",
          body: { sources: clip.paths, target: current.path, mode: mode },
          success: mode === "move" ? t("已移动") : t("已拷贝到当前文件夹"),
          onDone: mode === "move" ? function (body) {
            var results = (body && body.results) || [];
            if (results.length === 0) return;
            pushUndo({
              label: tf("移动 {n} 项", { n: results.length }),
              run: function () {
                return Promise.all(results.map(function (item) {
                  return postOk("/transfer", {}, {
                    sources: [item.path],
                    target: parentOf(item.from && item.from !== item.path ? item.from : item.path),
                    mode: "move",
                  });
                }));
              },
            });
          } : null,
        });
        if (mode === "move") {
          remembered.clipboard = null;
          setClipboard(null);
        }
      }, [mutate, notify]);

      /** Ask for a name, then create a folder in the current directory. */
      function askNewFolder() {
        var current = listingRef.current;
        if (!current) return;
        setDialog({
          kind: "prompt", title: t("新建文件夹"), label: t("文件夹名称"), value: t("未命名文件夹"), confirmLabel: t("创建"),
          onSubmit: function (name) {
            mutate({
              route: "/mkdir", params: { path: current.path, name: name }, success: t("已新建文件夹"),
              onDone: function (body) {
                pushUndo({ label: t("新建文件夹"), run: function () { return postOk("/trash", { path: body.path }); } });
              },
            });
          },
        });
      }

      /** Ask for a name, then create an empty file in the current directory. */
      function askNewFile() {
        var current = listingRef.current;
        if (!current) return;
        setDialog({
          kind: "prompt", title: t("新建文件"), label: t("文件名称"), value: t("未命名.txt"), confirmLabel: t("创建"),
          onSubmit: function (name) {
            mutate({
              route: "/newfile", params: { path: current.path, name: name }, success: t("已新建文件"),
              onDone: function (body) {
                pushUndo({ label: t("新建文件"), run: function () { return postOk("/trash", { path: body.path }); } });
              },
            });
          },
        });
      }

      /** Open the rename dialog for one entry. */
      function askRename(entry) {
        setDialog({
          kind: "prompt", title: t("重新命名"), label: t("新名称"), value: entry.name, confirmLabel: t("重新命名"),
          onSubmit: function (name) {
            var original = entry.name;
            mutate({
              route: "/rename", params: { path: entry.path, name: name }, success: t("已重新命名"),
              onDone: function (body) {
                pushUndo({
                  label: t("重命名 ") + original,
                  run: function () { return postOk("/rename", { path: body.path, name: original }); },
                });
              },
            });
          },
        });
      }

      /** Ask before moving one entry to the Trash. */
      function askTrash(entry) {
        setDialog({
          kind: "confirm", title: t("移到废纸篓"), danger: true, confirmLabel: t("移到废纸篓"),
          message: tf("“{name}”将被移到废纸篓，可以从废纸篓找回。", { name: entry.name }),
          onConfirm: function () { moveSelectionToTrash([entry]); },
        });
      }

      /** The entries a context-menu command should act on. */
      function menuSelection(entry) {
        var entries = selectionEntries();
        if (!entries.some(function (item) { return item.path === entry.path; })) entries = [entry];
        if (entries.length === 0) entries = [entry];
        return entries;
      }

      /** Duplicate one or several entries. */
      function duplicateSelection(entries) {
        setBusy(true);
        var made = [];
        var chain = Promise.resolve();
        entries.forEach(function (item) {
          chain = chain.then(function () {
            return postOk("/duplicate", { path: item.path }).then(function (body) { made.push(body); });
          });
        });
        chain.then(function () {
          setBusy(false);
          notify(tf("已复制 {n} 项副本", { n: made.length }), "info");
          var current = listingRef.current;
          load(current ? current.path : null, undefined, "neutral");
        }, function (failure) {
          setBusy(false);
          notify(String((failure && failure.message) || failure), "error");
        });
      }

      /** Copy or move the current selection through the folder picker. */
      function askTransferTo(mode, entry) {
        var entries = menuSelection(entry);
        var current = listingRef.current;
        setDialog({
          kind: "transfer",
          mode: mode,
          count: entries.length,
          places: (sideShortcuts || []).filter(function (item) {
            return ["desktop", "documents", "downloads"].indexOf(item.id) !== -1;
          }).map(function (item) {
            return { id: item.id, label: currentLang === "en" ? item.labelEn : item.label, path: item.path };
          }),
          root: current ? (current.root || "/") : "/",
          onConfirm: function (destination, conflict) {
            var target = String(destination || "").trim();
            if (!target) return;
            setBusy(true);
            postOk("/transfer", {}, { sources: entries.map(function (item) { return item.path; }), target: target, mode: mode, conflict: conflict || "keep" }).then(function () {
              setBusy(false);
              notify(mode === "copy" ? tf("已复制 {n} 项", { n: entries.length }) : tf("已移动 {n} 项", { n: entries.length }), "info");
              var live = listingRef.current;
              load(live ? live.path : null, undefined, "neutral");
            }, function (failure) {
              setBusy(false);
              notify(String((failure && failure.message) || failure), "error");
            });
          },
        });
      }

      /** Add the current selection to an existing zip chosen by the user. */
      function askArchiveAdd(entry) {
        var entries = menuSelection(entry);
        var current = listingRef.current;
        var root = current ? current.path : parentOf(entry.path);
        var base = entries.length === 1 ? String(entries[0].name || "archive").replace(/\.[^.]+$/, "") : "archive";
        var suggested = (root || "").replace(/[\\/]$/, "") + "/" + base + ".zip";
        if (entries.some(function (item) { return item.path === suggested; })) {
          suggested = (root || "").replace(/[\\/]$/, "") + "/" + base + "-combined.zip";
        }
        setDialog({
          kind: "prompt",
          title: t("添加到压缩文件"),
          label: t("压缩文件路径"),
          value: suggested,
          confirmLabel: t("添加"),
          onSubmit: function (target) {
            var destination = String(target || "").trim();
            if (!destination) return;
            setBusy(true);
            postOk("/archive-add", {}, { sources: entries.map(function (item) { return item.path; }), target: destination }).then(function (body) {
              setBusy(false);
              notify(tf("已添加到压缩文件：{name}", { name: (body && body.name) || destination }), "info");
              var live = listingRef.current;
              load(live ? live.path : null, undefined, "neutral");
            }, function (failure) {
              setBusy(false);
              notify(String((failure && failure.message) || failure), "error");
            });
          },
        });
      }

      /** Extract a zip into a folder chosen by the user. */
      function askExtractTo(entry) {
        var current = listingRef.current;
        setDialog({
          kind: "prompt",
          title: t("解压到…"),
          label: t("目标文件夹"),
          value: current ? current.path : parentOf(entry.path),
          confirmLabel: t("解压"),
          onSubmit: function (target) {
            var destination = String(target || "").trim();
            if (!destination) return;
            setBusy(true);
            postOk("/extract", {}, { path: entry.path, target: destination }).then(function (body) {
              setBusy(false);
              notify(tf("已解压到：{name}", { name: (body && body.path) || destination }), "info");
              var live = listingRef.current;
              load(live ? live.path : null, undefined, "neutral");
            }, function (failure) {
              setBusy(false);
              notify(String((failure && failure.message) || failure), "error");
            });
          },
        });
      }

      /** Run one context-menu command. */
      function menuAction(id) {
        var entry = menu && menu.entry;
        var current = listingRef.current;
        setMenu(null);
        setSubmenu(null);
        if (!id) return;
        if (id === "refresh") { load(current ? current.path : null, undefined, "neutral"); return; }
        if (id === "revealHere") { if (current) revealPath(current.path); return; }
        if (id === "paste") { paste(); return; }
        if (id === "mkdir") { askNewFolder(); return; }
        if (id === "newfile") { askNewFile(); return; }
        if (!entry) return;
        if (id === "open") { openEntry(entry); return; }
        if (id === "preview") {
          setPaneBoth(true, "preview");
          setSelected(entry);
          setSelectedPaths([entry.path]);
          fillPane(entry);
          return;
        }
        if (id === "info") { setSelected(entry); openInfo(entry); return; }
        if (id === "openApp") { openWithApp(entry.path); return; }
        if (id === "reveal") { revealPath(entry.path); return; }
        if (id === "copy") { clipboardFromSelection("copy"); return; }
        if (id === "cut") { clipboardFromSelection("cut"); return; }
        if (id === "copyPath" || id === "copyRel" || id === "copyName") {
          var picked = menuSelection(entry);
          var values = picked.map(function (item) {
            if (id === "copyPath") return item.path;
            if (id === "copyRel") return relativeTo(item.path, current ? current.root : null);
            return item.name;
          });
          var doneLabel = id === "copyPath" ? tf("已复制 {n} 个路径", { n: values.length })
            : id === "copyRel" ? tf("已复制 {n} 个相对路径", { n: values.length })
            : tf("已复制 {n} 个名称", { n: values.length });
          copyText(values.join("\n"), doneLabel);
          return;
        }
        if (id === "download") { downloadFile(entry.path); return; }
        if (id === "archive") { archivePaths(menuSelection(entry).map(function (item) { return item.path; })); return; }
        if (id === "archiveAdd") { askArchiveAdd(entry); return; }
        if (id === "copyTo") { askTransferTo("copy", entry); return; }
        if (id === "moveTo") { askTransferTo("move", entry); return; }
        if (id === "extractTo") { askExtractTo(entry); return; }
        if (id === "extractAll") { extractArchive(entry); return; }
        if (id === "duplicate") {
          var copies = menuSelection(entry);
          if (copies.length > 1) { duplicateSelection(copies); return; }
          mutate({
            route: "/duplicate", params: { path: entry.path }, success: t("已复制副本"),
            onDone: function (body) {
              pushUndo({ label: t("复制副本文件"), run: function () { return postOk("/trash", { path: body.path }); } });
            },
          });
          return;
        }
        if (id === "rename") { askRename(entry); return; }
        if (id === "attach") { sendToSession(menuSelection(entry)); return; }
        if (id === "favorite") { toggleFavorite(entry); return; }
        if (id === "quote") { quoteToSession(menuSelection(entry)); return; }
        if (id === "addWorkspace") { askAddWorkspace(entry); return; }
        if (id === "openTerm") { openTerminalAt(entry.dir ? entry.path : parentOf(entry.path)); return; }
        if (id === "trash") { askDeleteSelection(); return; }
        if (id === "restore") { restoreSelection(entry); return; }
      }

      /** Open the About dialog and fetch the manifest once. */
      function openAbout() {
        setDialog({ kind: "about" });
        if (about) return;
        apiGet("/meta").then(function (result) {
          if (result.ok) setAbout(result.body);
        }).catch(function () { /* the dialog still shows its fallbacks */ });
      }

      /** Open the workspace switcher with a freshly read list. */
      function openWorkspacePopup(event) {
        setWsItems(readWorkspaces(workspacesRef.current));
        openPopup("workspace", event);
      }

      /** Open one of the toolbar popups under its button. */
      function openPopup(kind, event) {
        closeOtherMenus("popup");
        var rect = event && event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
        setPopup({
          kind: kind,
          x: rect ? rect.left : 40,
          y: rect ? rect.bottom + 6 : 90,
        });
      }

      /** Run one toolbar command. */
      function toolAction(id) {
        if (id === "cut") { clipboardFromSelection("cut"); return; }
        if (id === "copy") { clipboardFromSelection("copy"); return; }
        if (id === "paste") { paste(); return; }
        if (id === "rename") {
          var entries = selectionEntries();
          if (entries.length !== 1) { notify(t("重命名只针对单个条目"), "error"); return; }
          askRename(entries[0]);
          return;
        }
        if (id === "trash") { askDeleteSelection(); return; }
      }

      /** Run one popup command. */
      function popupAction(id) {
        var origin = popup;
        setPopup(null);
        if (id.indexOf("ws:") === 0) {
          if (id === "ws:add") { if (listing) askAddWorkspace({ path: listing.path, name: listing.name, dir: true }); return; }
          if (id === "ws:none") return;
          var chosen = wsItems.filter(function (workspace) { return "ws:" + workspace.workspaceId === id; })[0];
          if (!chosen) return;
          if (listingRef.current && samePath(listingRef.current.path, chosen.path)) return;
          load(chosen.path, undefined, "neutral");
          notify(tf("已切换到工作区：{name}", { name: chosen.title || chosen.path }), "info");
          return;
        }
        if (id === "new:folder") { askNewFolder(); return; }
        if (id === "new:file") { askNewFile(); return; }
        if (id === "upload:file") { if (uploadInputRef.current) uploadInputRef.current.click(); return; }
        if (id === "upload:folder") { if (folderInputRef.current) folderInputRef.current.click(); return; }
        if (id === "archive:selection") { archivePaths(selectionEntries().map(function (entry) { return entry.path; })); return; }
        if (id.indexOf("sortdir:") === 0) { setSortDir(id.slice(8)); return; }
        if (id.indexOf("sort:") === 0) {
          var nextSort = id.slice(5);
          setSort(nextSort);
          setSortDir(SORT_DEFAULT_DIR[nextSort] || "asc");
          return;
        }
        if (id === "undo") { runUndo(); return; }
        if (id === "all") { selectAllRows(); return; }
        if (id === "none") { clearSelection(); return; }
        if (id === "invert") { invertSelection(); return; }
        if (id === "options") {
          setDialog({ kind: "options" });
          if (!about) {
            apiGet("/meta").then(function (result) {
              if (result.ok) setAbout(result.body);
            }).catch(function () { /* the dialog shows a dash until the manifest loads */ });
          }
          return;
        }
        if (id === "about") { openAbout(); return; }
      }

      /** Turn the breadcrumb bar into an editable path field. */
      function startAddressEdit() {
        if (!listing) return;
        setAddressDraft(listing.path);
      }

      /** Resolve a typed path against the current folder, the home root and "~". */
      function resolveAddress(text, base, root) {
        var raw = String(text || "").trim();
        if (!raw) return null;
        if (raw === "~") raw = root || "/";
        else if (/^~[\\/]/.test(raw)) raw = (root || "") + raw.slice(1);
        var drive = /^([A-Za-z]:)/.exec(raw);
        var unc = raw.indexOf("\\\\") === 0;
        if (!drive && !unc && !/^[\\/]/.test(raw)) raw = (base || root || "/") + "/" + raw;
        var parts = raw.split(/[\\/]+/).filter(Boolean);
        var out = [];
        parts.forEach(function (part) {
          if (part === ".") return;
          if (part === "..") { out.pop(); return; }
          out.push(part);
        });
        // C:\Users\me  /  \\server\share\dir  /  /Users/me
        if (drive) return drive[1] + "\\" + out.slice(1).join("\\");
        if (unc) return "\\\\" + out.join("\\");
        return "/" + out.join("/");
      }

      /** Leave edit mode and jump to the typed path (a file opens its folder). */
      function commitAddress(text) {
        var base = listing ? listing.path : null;
        // "~" and relative entry still mean the user's home, not the volume root.
        var root = homePathRef.current || (listing ? listing.root : null);
        setAddressDraft(null);
        var next = resolveAddress(text, base, root);
        if (!next) return;
        apiGet("/stat", { path: next }).then(function (result) {
          if (result.ok && result.body && result.body.dir === false) {
            // Typed a file: show its folder and keep the file focused.
            var parent = result.body.parent;
            if (!parent) throw new Error("no parent");
            load(parent, next, "in");
            return;
          }
          load(next, undefined, "in");
        }).catch(function () {
          load(next, undefined, "in");
        });
      }

      // ⌘L focuses the address bar, the way a browser does.
      useEffect(function () {
        if (typeof window === "undefined" || !window.addEventListener) return undefined;
        var onKey = function (event) {
          if (!(event.metaKey || event.ctrlKey) || (event.key !== "l" && event.key !== "L")) return;
          var node = rootRef.current;
          if (!node || !node.contains || !node.contains(document.activeElement)) return;
          event.preventDefault();
          startAddressEdit();
        };
        window.addEventListener("keydown", onKey);
        return function () { window.removeEventListener("keydown", onKey); };
      }, [listing]);

      useEffect(function () {
        if (addressDraft === null) return;
        var node = addressRef.current;
        if (node && node.focus) {
          node.focus();
          if (node.select) node.select();
        }
      }, [addressDraft]);

      /** Filter one entry (or search hit) by the type/size settings. */
      function matchesSearchFilters(entry) {
        if (!entry) return false;
        if (searchType !== "all") {
          if (searchType === "folder") {
            if (!entry.dir) return false;
          } else {
            if (entry.dir) return false;
            var docs = ["text", "word", "pdf", "excel", "ppt", "doc", "sheet"];
            var known = docs.concat(["image", "video", "audio", "archive"]);
            if (searchType === "doc" && docs.indexOf(entry.kind) === -1) return false;
            if (searchType === "image" && entry.kind !== "image") return false;
            if (searchType === "video" && entry.kind !== "video") return false;
            if (searchType === "audio" && entry.kind !== "audio") return false;
            if (searchType === "archive" && entry.kind !== "archive") return false;
            if (searchType === "other" && known.indexOf(entry.kind) !== -1) return false;
          }
        }
        if (searchMin !== null || searchMax !== null) {
          if (entry.dir) return false;
          var size = entry.size || 0;
          if (searchMin !== null && size < searchMin) return false;
          if (searchMax !== null && size > searchMax) return false;
        }
        return true;
      }

      function openSearchFilters(event) {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        if (searchPanelOpen) { setSearchPanelOpen(false); return; }
        var node = searchFilterBtnRef.current;
        if (!node) return;
        var rect = node.getBoundingClientRect();
        var viewWidth = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var viewHeight = (typeof window !== "undefined" && window.innerHeight) || 800;
        var width = Math.min(440, viewWidth - 16);
        var left = Math.max(8, Math.min(rect.right - width, viewWidth - width - 8));
        var top = rect.bottom + 8;
        var maxHeight = Math.max(240, viewHeight - top - 12);
        setSearchPanelAnchor({ left: left, top: top, maxHeight: maxHeight });
        setSearchPanelOpen(true);
        setMenu(null);
        setPopup(null);
      }

      function applySearchFilters(next) {
        setQuery(next.query);
        setSearchDeep(next.deep);
        setSearchMode(next.mode);
        setSearchType(next.type);
        setSearchMin(next.minBytes);
        setSearchMax(next.maxBytes);
        setSearchUnit(next.unit);
        setSearchPanelOpen(false);
      }

      useEffect(function () {
        if (!searchPanelOpen) return undefined;
        var onKey = function (event) {
          if (event.key === "Escape") { event.preventDefault(); setSearchPanelOpen(false); }
        };
        window.addEventListener("keydown", onKey, true);
        return function () { window.removeEventListener("keydown", onKey, true); };
      }, [searchPanelOpen]);

      var mergedRowRef = useRef(new Map());
      var sortOrderRef = useRef({ listing: null, query: "", showHidden: false, sort: "", sortDir: "", entries: null });
      var rows = useMemo(function () {
        if (!listing) return [];
        var needle = query.trim().toLowerCase();
        var mergeEntry = function (entry) {
          var meta = entryMeta[entry.path];
          if (!meta) return entry;
          var cached = mergedRowRef.current.get(entry.path);
          if (cached && cached.base === entry && cached.meta === meta) return cached.row;
          var row = Object.assign({}, entry, meta, { meta: true });
          mergedRowRef.current.set(entry.path, { base: entry, meta: meta, row: row });
          return row;
        };
        var filterEntry = function (entry) {
          if (!showHidden && entry.hidden) return false;
          if (!matchesSearchFilters(entry)) return false;
          if (!needle) return true;
          return entry.name.toLowerCase().indexOf(needle) !== -1;
        };
        var direction = sortDir === "desc" ? -1 : 1;
        var compareEntries = function (left, right) {
          if (left.dir !== right.dir) return left.dir ? -1 : 1;
          var compared = 0;
          if (sort === "size") compared = (left.size || 0) - (right.size || 0);
          else if (sort === "mtime") compared = (left.mtime || 0) - (right.mtime || 0);
          else if (sort === "birthtime") compared = (left.birthtime || 0) - (right.birthtime || 0);
          else if (sort === "atime") compared = (left.atime || 0) - (right.atime || 0);
          else if (sort === "type") compared = compareNames(left.kind || "", right.kind || "");
          else compared = compareNames(left.name, right.name);
          return compared * direction || compareNames(left.name, right.name);
        };
        var needsMetaSort = sort === "size" || sort === "mtime" || sort === "birthtime" || sort === "atime";
        if (!needsMetaSort) {
          // Name / type order does not depend on hydrated metadata: cache it.
          var cache = sortOrderRef.current;
          if (cache.listing !== listing || cache.query !== query || cache.showHidden !== showHidden || cache.sort !== sort || cache.sortDir !== sortDir) {
            var order = listing.entries.filter(filterEntry);
            order.sort(compareEntries);
            cache = { listing: listing, query: query, showHidden: showHidden, sort: sort, sortDir: sortDir, entries: order };
            sortOrderRef.current = cache;
          }
          return cache.entries.map(mergeEntry);
        }
        var merged = listing.entries.map(mergeEntry).filter(filterEntry);
        merged.sort(compareEntries);
        return merged;
      }, [listing, entryMeta, query, showHidden, sort, sortDir, searchType, searchMin, searchMax]);



      /** Keep the header grid aligned with the scrollable list when a scrollbar appears. */
      useEffect(function () {
        var node = rowsRef.current;
        if (!node) return undefined;
        var pane = node.parentElement;
        if (!pane) return undefined;
        var update = function () {
          var gutter = Math.max(0, node.offsetWidth - node.clientWidth);
          pane.style.setProperty("--dfx-scroll-gutter", gutter + "px");
        };
        update();
        if (typeof ResizeObserver === "undefined") return undefined;
        var observer = new ResizeObserver(update);
        observer.observe(node);
        return function () { observer.disconnect(); };
      }, [view, paneVisible, listing]);

      /** Measure the scroll viewport for the virtual list. */
      useEffect(function () {
        var node = rowsRef.current;
        if (!node) return undefined;
        var measure = function () {
          setViewportH(node.clientHeight || 600);
          setViewportW(node.clientWidth || 800);
        };
        measure();
        var observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
        if (observer) observer.observe(node);
        return function () { if (observer) observer.disconnect(); };
      }, [view, status, listing && listing.path]);

      /** A new folder must start at the top: a stale offset would blank the virtual window. */
      useEffect(function () {
        setScrollTop(0);
        var node = rowsRef.current;
        if (node && node.scrollTop) node.scrollTop = 0;
      }, [listing && listing.path, query, showHidden, sort, view]);

      /** One-line search summary: host search with timing, or local filter count. */
      var searchNote = null;
      if (query.trim() && rows.length >= 0) {
        var needleNow = query.trim();
        if (searchTiming && (searchDeep || searchMode === "content")) {
          searchNote = searchTiming.error
            ? tf("搜索失败 · {ms}ms", { ms: String(searchTiming.ms) })
            : tf("搜索 {n} 条 · {ms}ms", { n: String(searchTiming.hits), ms: String(searchTiming.ms) });
        } else if (!searchDeep && searchMode !== "content" && needleNow) {
          searchNote = tf("筛选 {n} 条", { n: String(rows.length) });
        }
      }

      /** Folder / file split and the plain-file total of the current folder. */
      var footerStats = useMemo(function () {
        var list = rows || [];
        var dirs = 0;
        var files = 0;
        var bytes = 0;
        for (var i = 0; i < list.length; i += 1) {
          if (list[i].dir) dirs += 1;
          else { files += 1; bytes += list[i].size || 0; }
        }
        return { dirs: dirs, files: files, bytes: bytes };
      }, [rows]);

      var crumbs = useMemo(function () { return crumbsOf(listing); }, [listing]);

      useEffect(function () {
        if (!popup) return undefined;
        var close = function (event) {
          var target = event && event.target;
          if (target && target.closest && target.closest(".dfx-menu")) return;
          setPopup(null);
        };
        var onKey = function (event) { if (event.key === "Escape") setPopup(null); };
        window.addEventListener("mousedown", close);
        window.addEventListener("keydown", onKey);
        window.addEventListener("resize", close);
        return function () {
          window.removeEventListener("mousedown", close);
          window.removeEventListener("keydown", onKey);
          window.removeEventListener("resize", close);
        };
      }, [popup]);

      var popupItems = useMemo(function () {
        if (!popup) return [];
        if (popup.kind === "new") {
          return [
            { id: "new:folder", label: t("新建文件夹…"), icon: "folder" },
            { id: "new:file", label: t("新建文件…"), icon: "file" },
          ];
        }
        if (popup.kind === "upload") {
          if (!remoteMode) return [];
          return [
            { id: "upload:file", label: t("上传文件…"), icon: "upload", hint: t("从本机上传") },
            { id: "upload:folder", label: t("上传文件夹…"), icon: "folderPlus", hint: t("从本机上传") },
          ];
        }
        if (popup.kind === "workspace") {
          var activeWorkspace = currentWorkspace();
          var rows = wsItems.map(function (workspace) {
            return {
              id: "ws:" + workspace.workspaceId,
              label: workspace.title || workspace.path,
              hint: shortPath(workspace.path),
              checked: !!activeWorkspace && activeWorkspace.workspaceId === workspace.workspaceId,
            };
          });
          if (rows.length === 0) rows.push({ id: "ws:none", label: t("还没有工作区"), icon: "briefcase", disabled: true });
          rows.push({ separator: true });
          rows.push({ id: "ws:add", label: t("把当前文件夹添加为工作区"), icon: "briefcase", disabled: !listing });
          return rows;
        }
        if (popup.kind === "sort") {
          return [
            { id: "sort:name", label: t("名称"), checked: sort === "name" },
            { id: "sort:size", label: t("大小"), checked: sort === "size" },
            { id: "sort:type", label: t("类型"), checked: sort === "type" },
            { id: "sort:mtime", label: t("修改日期"), checked: sort === "mtime" },
            { id: "sort:birthtime", label: t("创建日期"), checked: sort === "birthtime" },
            { id: "sort:atime", label: t("最近访问"), checked: sort === "atime" },
            { separator: true },
            { id: "sortdir:desc", label: t("由大到小"), checked: sortDir === "desc" },
            { id: "sortdir:asc", label: t("由小到大"), checked: sortDir === "asc" },
          ];
        }
        // From the host's own browser the file picker is a detour through the
        // network to the disk sitting next to you: the row only exists remotely.
        var uploadRows = remoteMode
          ? [
            { id: "upload:file", label: t("上传文件…"), icon: "upload", disabled: !listing, hint: t("从本机上传") },
            { id: "upload:folder", label: t("上传文件夹…"), icon: "folderPlus", disabled: !listing, hint: t("从本机上传") },
            { separator: true },
          ]
          : [];
        return uploadRows.concat([
          { separator: true },
          { id: "undo", label: undoStack.length > 0 ? t("撤销 ") + undoStack[0].label : t("撤销"), icon: "undo", hint: accel("Z"), disabled: undoStack.length === 0 },
          { separator: true },
          { id: "all", label: t("全部选择"), icon: "check", hint: accel("A") },
          { id: "none", label: t("全部取消"), icon: "close", hint: IS_MAC ? "⌘⇧A" : "Ctrl+Shift+A" },
          { id: "invert", label: t("反向选择"), icon: "viewInvert", hint: IS_MAC ? "⌘⌥A" : "Ctrl+Alt+A" },
          { separator: true },
          { id: "options", label: t("选项"), icon: "sliders" },
        ]);
      }, [popup, sort, sortDir, showHidden, view, paneMode, undoStack, wsItems, listing, remoteMode]);

      /** The trash folder reported by the host, when this platform has one. */
      var trashPath = null;
      for (var ti = 0; ti < sideShortcuts.length; ti += 1) {
        if (sideShortcuts[ti].id === "trash") trashPath = sideShortcuts[ti].path;
      }
      var slashPath = function (value) { return String(value || "").replace(/\\/g, "/"); };
      var inTrash = Boolean(trashPath && listing && (function () {
        var here = slashPath(listing.path);
        var root = slashPath(trashPath);
        return here === root || here.indexOf(root + "/") === 0;
      })());

      var menuItems = useMemo(function () {
        if (!menu) return [];
        var entry = menu.entry;
        if (entry) {
          var folder = !!entry.dir;
          var pickedForHint = selectionEntries();
          if (!pickedForHint.some(function (item) { return item.path === entry.path; })) pickedForHint = [entry];
          var singleHint = pickedForHint.length > 1 ? t("仅当前项") : undefined;
          var groups = [];
          if (inTrash) {
            groups.push([{ id: "restore", label: t("还原文件"), icon: "refresh" }]);
          }
          if (folder) {
            groups.push([
              { id: "open", label: t("打开"), icon: "folder", hint: singleHint },
              remoteMode ? null : { id: "openApp", label: t("用默认应用打开"), icon: "external", hint: singleHint },
            ]);
            groups.push([
              remoteMode ? null : { id: "openTerm", label: t("在终端打开"), icon: "terminal", hint: singleHint },
              workspacesRef.current ? { id: "addWorkspace", label: t("添加为工作区"), icon: "briefcase", hint: singleHint } : null,
            ]);
            groups.push([
              { id: "quote", label: t("引用到输入框"), icon: "at", hint: singleHint },
            ]);
            groups.push([
              { id: "transfer", label: t("复制到 / 移动到"), icon: "copy", submenu: [
                { id: "copyTo", label: t("复制到…"), icon: "copy" },
                { id: "moveTo", label: t("移动到…"), icon: "folder" },
              ] },
              { id: "duplicate", label: t("复制副本文件"), icon: "squares" },
            ]);
            groups.push([
              { id: "copyPath", label: t("复制路径"), icon: "link" },
              { id: "copyName", label: t("复制名称"), icon: "text" },
            ]);
            groups.push([
              { id: "archiveGroup", label: t("压缩"), icon: "archive", submenu: [
                { id: "archive", label: t("压缩为ZIP"), icon: "archive" },
                { id: "archiveAdd", label: t("添加到压缩文件"), icon: "archive" },
              ] },
            ]);
            groups.push([
              remoteMode ? null : { id: "reveal", label: t("在访达中显示"), icon: "reveal", hint: singleHint },
              { id: "favorite", label: isFavorite(entry.path) ? t("取消收藏文件") : t("收藏文件"), icon: "star", hint: singleHint },
            ]);
          } else {
            var isZip = /\.zip$/i.test(entry.name);
            groups.push([
              { id: "preview", label: t("文件预览"), icon: "file", hint: singleHint },
              remoteMode ? null : { id: "openApp", label: t("用默认应用打开"), icon: "external" },
            ]);
            groups.push([
              remoteMode ? { id: "download", label: t("下载到本地"), icon: "download", hint: singleHint } : null,
            ]);
            groups.push([
              ATTACH_KINDS[entry.kind] ? { id: "attach", label: t("添加到会话"), icon: "clip" } : null,
              { id: "quote", label: t("引用到输入框"), icon: "at" },
            ]);
            groups.push([
              { id: "transfer", label: t("复制到 / 移动到"), icon: "copy", submenu: [
                { id: "copyTo", label: t("复制到…"), icon: "copy" },
                { id: "moveTo", label: t("移动到…"), icon: "folder" },
              ] },
              { id: "duplicate", label: t("复制副本文件"), icon: "squares" },
            ]);
            groups.push([
              { id: "copyPath", label: t("复制路径"), icon: "link" },
              { id: "copyName", label: t("复制名称"), icon: "text" },
            ]);
            groups.push([
              { id: "archiveGroup", label: isZip ? t("压缩与解压") : t("压缩"), icon: "archive", submenu: [
                isZip ? { id: "extractTo", label: t("解压到…"), icon: "archive", hint: singleHint } : null,
                isZip ? { id: "extractAll", label: t("全部解压缩"), icon: "archive", hint: singleHint } : null,
                { id: "archive", label: t("压缩为ZIP"), icon: "archive" },
                { id: "archiveAdd", label: t("添加到压缩文件"), icon: "archive" },
              ].filter(Boolean) },
            ]);
            groups.push([
              remoteMode ? null : { id: "reveal", label: t("在访达中显示"), icon: "reveal" },
            ]);
          }
          groups.push([
            { id: "info", label: t("显示详情"), icon: "info", hint: singleHint },
          ]);
          var menuRows = [];
          groups.forEach(function (group) {
            var kept = group.filter(Boolean);
            if (kept.length === 0) return;
            if (menuRows.length > 0) menuRows.push({ separator: true });
            menuRows.push.apply(menuRows, kept);
          });
          return menuRows;
        }
        return [
          { id: "mkdir", label: t("新建文件夹…"), icon: "folderPlus" },
          { id: "newfile", label: t("新建文件…"), icon: "filePlus" },
          { id: "paste", label: t("粘贴"), icon: "paste", hint: accel("V"), disabled: !clipboard },
          { separator: true },
          remoteMode ? null : { id: "revealHere", label: t("在访达中显示当前文件夹"), icon: "reveal" },
          { id: "refresh", label: t("刷新"), icon: "refresh" },
        ];
      }, [menu, clipboard, sideFavorites, remoteMode, inTrash, selectedPaths]);

      /**
       * Hand a document to the current conversation by dropping it on the
       * composer — the same path DSH's attach button and OS drag-and-drop use.
       * @param {object} entry - file entry
       * @returns {void}
       */
      function attachToSession(entry) {
        sendToSession([entry]);
      }

      /**
       * Hand one or more entries to the conversation: files ride in as
       * attachments, folders are mentioned by path (the composer has no way to
       * attach a folder).
       * @param {Array} entries - selected entries, in list order
       * @returns {void}
       */
      function sendToSession(entries) {
        var files = entries.filter(function (entry) { return !entry.dir; });
        var folders = entries.filter(function (entry) { return !!entry.dir; });
        if (files.length === 0 && folders.length === 0) return;
        if (sendToSessionBusyRef.current) return;
        sendToSessionBusyRef.current = true;
        setBusy(true);
        // Switch first: the user should see the conversation immediately while
        // the file bytes are still being read.
        var layout = layoutRef.current;
        if (layout && typeof layout.selectPanel === "function") layout.selectPanel(null);
        Promise.all(files.map(function (entry) {
          return fetch(API + "/raw?path=" + encodeURIComponent(entry.path)).then(function (response) {
            if (!response.ok) throw new Error(tf("读取文件失败（{status}）", { status: response.status }));
            return response.blob().then(function (blob) {
              return new File([blob], entry.name, { type: blob.type || "application/octet-stream" });
            });
          });
        })).then(function (made) {
          return waitForComposer(4000).then(function (card) {
            if (!card) throw new Error(t("没有找到会话输入框"));
            folders.forEach(function (folder) { insertComposerText(card, "@" + folder.path + "/ "); });
            var write = made.length > 0 ? writeComposerFiles(card, made) : Promise.resolve(true);
            return write.then(function (wrote) {
              if (made.length > 0 && !wrote) {
                var transfer = new DataTransfer();
                made.forEach(function (file) { transfer.items.add(file); });
                card.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: transfer }));
                card.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: transfer }));
                card.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
              }
              return waitForComposerFiles(card, made, 2500);
            }).then(function (attached) {
              if (attached || made.length === 0) return attached;
              // A freshly mounted composer can briefly swallow the change
              // event. Retry once once its intake is settled.
              return writeComposerFiles(card, made).then(function () {
                return waitForComposerFiles(card, made, 8000);
              });
            }).then(function (attached) {
              if (!attached) {
                // DSH 0.3's composer intake may ignore synthetic drops. Fall back
                // to the native atomic file reference so the action is never dead.
                if (insertNativeReferences(entries)) {
                  notify(tf("已作为引用添加到会话：{n} 项", { n: String(entries.length) }), "info");
                  return;
                }
                throw new Error(t("文件未能加入会话"));
              }
              notify(tf("已添加到会话：{n} 项", { n: String(entries.length) }), "info");
            });
          });
        }).catch(function (error) {
          var message = (error && error.message) || String(error);
          try { console.error(t("[dsh-file-explorer] 添加到会话失败："), message); } catch (ignored) {}
          notify(tf("添加到会话失败：{reason}", { reason: message }), "error");
        }).then(function () { sendToSessionBusyRef.current = false; setBusy(false); });
      }

      /**
       * Reference a file by path in the composer instead of uploading it, so the
       * agent reads it only when it needs to.
       * @param {object} entry - file entry
       * @returns {void}
       */
      function quoteToSession(input) {
        var entries = Array.isArray(input) ? input : [input];
        if (entries.length === 0) return;
        var layout = layoutRef.current;
        if (insertNativeReferences(entries)) {
          if (layout && typeof layout.selectPanel === "function") layout.selectPanel(null);
          return;
        }
        if (layout && typeof layout.selectPanel === "function") layout.selectPanel(null);
        waitForComposer(4000).then(function (card) {
          if (!card) throw new Error(t("没有找到会话输入框"));
          insertComposerText(card, entries.map(function (item) { return "@" + item.path + (item.dir ? "/" : ""); }).join(" ") + " ");
        }).catch(function (error) {
          var message = (error && error.message) || String(error);
          try { console.error(t("[dsh-file-explorer] 引用到输入框失败："), message); } catch (ignored) {}
        });
      }

      /**
       * Register a folder as a DSH workspace through the client workspace service.
       * @param {object} entry - folder entry carrying an absolute path
       * @returns {void}
       */
      function askAddWorkspace(entry) {
        var service = workspacesRef.current;
        if (!service || typeof service.create !== "function") {
          notify(t("当前版本没有工作区服务"), "error");
          return;
        }
        setDialog({
          kind: "confirm",
          title: t("添加为工作区"),
          confirmLabel: t("添加"),
          message: [
            t("确认要将 "),
            h("strong", { key: "name", className: "dfx-dialog-em" }, entry.name),
            t(" 添加为 DSH 工作区？"),
          ],
          onConfirm: function () { addWorkspace(entry, service); },
        });
      }

      /**
       * Create the workspace and report the outcome.
       * @param {object} entry - folder entry
       * @param {object} service - ctx.workspaces
       * @returns {void}
       */
      function addWorkspace(entry, service) {
        setBusy(true);
        service.create({ path: entry.path }).then(
          function () {
            setBusy(false);
            setWsItems(readWorkspaces(service));
            notify(tf("已添加为工作区：{name}", { name: entry.name }), "info");
          },
          function (error) {
            setBusy(false);
            var message = (error && (error.message || error.code)) || t("添加失败");
            notify(String(message).slice(0, 120), "error");
          },
        );
      }

      /** Open the empty-area context menu at the pointer. */
      function openAreaMenu(event) {
        event.preventDefault();
        if (event.target && event.target.closest && event.target.closest(".dfx-row, .dfx-tile")) return;
        closeOtherMenus("row");
        setMenu({ x: event.clientX, y: event.clientY, entry: null });
      }

      /** Select a row and open its context menu. */
      function openRowMenu(event, entry) {
        event.preventDefault();
        event.stopPropagation();
        // Right-click only selects and opens the menu: it must not pull the
        // entry into the preview pane, which stays on whatever it showed.
        if (selectedPaths.indexOf(entry.path) === -1) {
          setSelected(entry);
          setSelectedPaths([entry.path]);
          setAnchorPath(entry.path);
        }
        closeOtherMenus("row");
        setMenu({ x: event.clientX, y: event.clientY, entry: entry });
        if (rowsRef.current && rowsRef.current.focus) rowsRef.current.focus({ preventScroll: true });
      }

      /** Keyboard navigation and file shortcuts on the list. */
      function onKeyDown(event) {
        var meta = event.metaKey || event.ctrlKey;
        // ⌘S / Ctrl+S saves the editor draft; the textarea keeps focus.
        if (meta && (event.key === "s" || event.key === "S") && editor) {
          saveEditing(false);
          event.preventDefault();
          return;
        }
        if (meta && (event.key === "1" || event.key === "2" || event.key === "3")) {
          changeView(VIEW_MODES[Number(event.key) - 1]);
          event.preventDefault();
          return;
        }
        if (meta && (event.key === "z" || event.key === "Z")) {
          if (undoStack.length === 0) return;
          event.preventDefault();
          event.stopPropagation();
          runUndo();
          return;
        }
        if (meta && (event.key === "a" || event.key === "A")) {
          if (event.shiftKey) { clearSelection(); } else if (event.altKey) { invertSelection(); } else { selectAllRows(); }
          event.preventDefault();
          return;
        }
        if ((event.key === " " || event.code === "Space") && selected && !editor && !dialog) {
          event.preventDefault();
          if (quickLook) { setQuickLook(null); return; }
          // A folder has no preview payload; opening the overlay would leave it
          // spinning on "loading" forever.
          if (selected.dir) { notify(t("文件夹不支持快速预览"), "info"); return; }
          setQuickLook(selected);
          return;
        }
        if ((event.key === "Escape" || event.code === "Escape") && quickLook) {
          event.preventDefault();
          event.stopPropagation();
          setQuickLook(null);
          return;
        }
        if (event.key === "Escape" && !meta) {
          clearSelection();
          return;
        }
        if (meta && (event.key === "c" || event.key === "C")) {
          clipboardFromSelection("copy");
          event.preventDefault();
          return;
        }
        if (meta && (event.key === "x" || event.key === "X")) {
          clipboardFromSelection("cut");
          event.preventDefault();
          return;
        }
        if (meta && (event.key === "v" || event.key === "V")) {
          paste();
          event.preventDefault();
          return;
        }
        if (event.key === "Delete" || (meta && event.key === "Backspace")) {
          askDeleteSelection();
          event.preventDefault();
          return;
        }
        if (event.key === "F2" && selected) {
          askRename(selected);
          event.preventDefault();
          return;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (rows.length === 0) return;
          event.preventDefault();
          var index = selected ? rows.findIndex(function (row) { return row.path === selected.path; }) : -1;
          var next = event.key === "ArrowDown" ? Math.min(index + 1, rows.length - 1) : Math.max(index - 1, 0);
          var entry = rows[next];
          if (!entry) return;
          selectEntry(entry);
          return;
        }
        if (event.key === "Enter" && selected) {
          event.preventDefault();
          openEntry(selected);
          return;
        }
        if (event.key === "Backspace" && listing && listing.parent) {
          event.preventDefault();
          load(listing.parent, undefined, "out");
        }
      }

      /** One draggable column edge in the list header. */
      var colResizer = function (key) {
        return h("button", {
          type: "button",
          className: "dfx-col-resizer" + (resizing === key ? " dfx-col-resizer--active" : ""),
          "aria-label": t("调整列宽"),
          title: t("拖动调整列宽，双击恢复默认"),
          tabIndex: -1,
          onMouseDown: function (event) { startColumnResize(key, event); },
          onDoubleClick: function (event) { event.preventDefault(); event.stopPropagation(); resetColumn(key); },
          onClick: function (event) { event.stopPropagation(); },
        });
      };

      /** One clickable column label in the list header. */
      var headCell = function (key, label) {
        return h("button", {
          type: "button",
          className: "dfx-headcell",
          onClick: function () {
            if (sort === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
            else { setSort(key); setSortDir(SORT_DEFAULT_DIR[key] || "asc"); }
          },
        }, label, sort === key ? glyph("chevron", 11) : null, colResizer(key));
      };

      /** Column widths for the list header: null means "share the rest". */
      var COLUMN_KEYS = ["name", "type", "size", "mtime", "birthtime", "atime"];
      var COL_MIN = { name: 160, type: 64, size: 64, mtime: 96, birthtime: 112, atime: 112 };

      var columnsState = useState(function () {
        try {
          var stored = JSON.parse(window.localStorage.getItem(COLUMNS_KEY) || "null");
          if (stored && typeof stored === "object") {
            var clean = {};
            COLUMN_KEYS.forEach(function (key) {
              var value = Number(stored[key]);
              if (Number.isFinite(value) && value >= COL_MIN[key]) clean[key] = Math.round(value);
            });
            return clean;
          }
        } catch (error) { /* fall through to the defaults */ }
        return {};
      });
      var columnWidths = columnsState[0];
      var setColumnWidths = columnsState[1];
      var [resizing, setResizing] = useState(null);

      /**
       * The transition class for the current navigation, honouring the effect
       * picked in 选项 and the "no animation" switch.
       * @param {string} base - "dfx-rows" or "dfx-head"
       * @returns {string} a leading-space class list, or an empty string
       */
      function motionClass(base) {
        if (!navMotion.dir || !anim.enabled) return "";
        var effect = navMotion.dir === "neutral"
          ? "neutral"
          : anim.effect === "slide" ? navMotion.dir : anim.effect;
        return " " + base + "--" + effect;
      }

      var columnStyle = useMemo(function () {
        var style = {};
        COLUMN_KEYS.forEach(function (key) {
          if (key === "name") {
            style["--dfx-col-name"] = columnWidths.name ? columnWidths.name + "px" : "1fr";
          } else {
            style["--dfx-col-" + key] = (columnWidths[key] || COLUMN_DEFAULT[key]) + "px";
          }
        });
        return style;
      }, [columnWidths]);

      /** Persist the widths after a drag. */
      var saveColumns = useCallback(function (next) {
        try { window.localStorage.setItem(COLUMNS_KEY, JSON.stringify(next)); } catch (error) { /* ignore */ }
      }, []);

      /**
       * Start dragging one column's right edge.
       * @param {string} key - column id
       * @param {object} event - pointer/mouse event
       * @returns {void}
       */
      function startColumnResize(key, event) {
        if (event.button !== undefined && event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        var handle = event.currentTarget;
        var header = handle && handle.parentElement ? handle.parentElement : null;
        var startWidth = header && typeof header.getBoundingClientRect === "function"
          ? Math.round(header.getBoundingClientRect().width)
          : (columnWidths[key] || COLUMN_DEFAULT[key]);
        if (key === "name" && !columnWidths.name) {
          startWidth = startWidth || 240;
        }
        var startX = event.clientX;
        setResizing(key);
        var next = Object.assign({}, columnWidths);
        function onMove(moveEvent) {
          var width = Math.max(COL_MIN[key], Math.round(startWidth + (moveEvent.clientX - startX)));
          next[key] = width;
          setColumnWidths(Object.assign({}, next));
        }
        function onUp() {
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
          setResizing(null);
          saveColumns(next);
        }
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      }

      /** Restore one column to its default width. */
      function resetColumn(key) {
        var next = Object.assign({}, columnWidths);
        delete next[key];
        setColumnWidths(next);
        saveColumns(next);
      }

      /** Wrap every occurrence of the query, so hits can be spotted at a glance. */
      var highlightMatch = function (text, needle) {
        var value = String(text || "");
        var term = String(needle || "").trim();
        if (!term) return value;
        var lower = value.toLowerCase();
        var target = term.toLowerCase();
        var parts = [];
        var from = 0;
        var at = lower.indexOf(target, from);
        var guard = 0;
        while (at !== -1 && guard < 12) {
          if (at > from) parts.push(value.slice(from, at));
          parts.push(h("mark", { className: "dfx-hit", key: "m" + parts.length }, value.slice(at, at + term.length)));
          from = at + term.length;
          at = lower.indexOf(target, from);
          guard += 1;
        }
        if (from === 0) return value;
        if (from < value.length) parts.push(value.slice(from));
        return parts;
      };

      /** Keep a hit's preview kind aligned with the listing's kind names. */
      var KIND_ALIAS = { markdown: "text", json: "text", csv: "text", tsv: "text", html: "text" };

      /** Turn search hits into the same entry objects the views already draw. */
      var searchEntries = function () {
        var hits = (searchResult && searchResult.hits) || [];
        return hits.map(function (hit) {
          var preview = hit.dir ? null : previewKindOf({ name: hit.name });
          var kind = hit.dir ? "folder" : KIND_ALIAS[preview] || preview || "other";
          return {
            name: hit.name,
            path: hit.path,
            dir: !!hit.dir,
            size: hit.size,
            mtime: hit.mtime,
            hidden: !!hit.hidden,
            kind: hit.kind || kind,
            hit: hit,
            snippet: String(hit.text || ""),
          };
        }).filter(matchesSearchFilters);
      };

      /** A hit lives in another folder, so selecting it also updates its preview. */
      var selectSearchHit = function (entry) {
        setSelectedPaths([entry.path]);
        setSelected(entry);
        setAnchorPath(entry.path);
        if (prefs.pointPreview !== false) fillPane(entry);
      };

      /** Count / mode / budget bar above the result list. */
      var searchSummary = function () {
        if (!searchResult) return null;
        var hits = searchResult.hits || [];
        var shown = searchEntries().length;
        var content = searchResult.mode === "content";
        return h("div", { className: "dfx-searchsum" },
          h("span", { className: "dfx-searchsum-count" }, shown !== hits.length
            ? tf("筛选后 {shown} / {total} 个结果", { shown: String(shown), total: String(hits.length) })
            : tf("{n} 个结果", { n: String(hits.length) })),
          h("span", { className: "dfx-searchsum-chip" }, content ? t("内容") : t("名称")),
          searchResult.truncated ? h("span", { className: "dfx-searchsum-chip dfx-searchsum-chip--warn" }, t("已截断")) : null,
          h("span", { className: "dfx-searchsum-meta" }, tf("扫描 {n} 项 · {ms} ms", {
            n: String(searchResult.scanned || 0),
            ms: String(searchResult.tookMs || 0),
          })));
      };

      /** The hit snippet line shared by tiles and rows. */
      var hitSnippet = function (entry, className) {
        if (!entry || !entry.hit || !entry.snippet) return null;
        return h("span", { className: className, title: entry.snippet },
          h("b", { className: "dfx-hit-line" }, ":" + String(entry.hit.line || 0)),
          highlightMatch(entry.snippet, query));
      };

      var searchHintActions = h("div", { className: "dfx-search-empty-actions" },
        h("button", {
          type: "button", className: "dfx-pill", disabled: searchDeep,
          onClick: function () { setSearchDeep(true); },
        }, (searchDeep ? "\u2713 " : "") + t("包含子文件夹")),
        h("button", {
          type: "button", className: "dfx-pill", disabled: searchMode === "content",
          onClick: function () { setSearchMode("content"); },
        }, (searchMode === "content" ? "\u2713 " : "") + t("搜索文件内容")));

      var searchGuideEmpty = h(Fragment, null,
        h("span", { className: "dfx-search-guide-kicker" }, t("再试一步")),
        h("b", { className: "dfx-search-guide-title" }, t("扩大搜索范围")),
        h("p", { className: "dfx-search-guide-text" }, t("两种方式任选，结果会直接回到左侧。")),
        h("div", { className: "dfx-search-guide-actions" },
          h("button", {
            type: "button", className: "dfx-search-guide-action", disabled: searchDeep,
            onClick: function () { setSearchDeep(true); },
          },
            h("span", { className: "dfx-search-guide-action-plus", "aria-hidden": "true" }, searchDeep ? "\u2713" : "+"),
            h("span", { className: "dfx-search-guide-action-copy" },
              h("b", null, t("包含子文件夹")),
              h("small", null, t("往下找所有子文件夹里的文件名")))),
          h("button", {
            type: "button", className: "dfx-search-guide-action", disabled: searchMode === "content",
            onClick: function () { setSearchMode("content"); },
          },
            h("span", { className: "dfx-search-guide-action-plus", "aria-hidden": "true" }, searchMode === "content" ? "\u2713" : "+"),
            h("span", { className: "dfx-search-guide-action-copy" },
              h("b", null, t("搜索文件内容")),
              h("small", null, t("不再只看文件名，打开文件读一遍"))))),
        h("button", { type: "button", className: "dfx-search-guide-clear", onClick: function () { setQuery(""); } }, t("清除搜索")));

      var rowActionsRef = useRef({});
      // Mutate the same object so memoised rows never hold stale callbacks.
      rowActionsRef.current.startDrag = startDrag;
      rowActionsRef.current.applyClick = applyClick;
      rowActionsRef.current.selectSearchHit = selectSearchHit;
      rowActionsRef.current.openSearchHit = openSearchHit;
      rowActionsRef.current.openEntry = openEntry;
      rowActionsRef.current.openRowMenu = openRowMenu;

      var allEntries = searchResult ? searchEntries() : rows;

      /**
       * Outside-access-scope guide shared by the blocked folder listing and
       * file previews. The text keys are localised through t().
       * @param {object} options - title/desc/hint keys plus button handlers
       * @returns {object} React element
       */
      var accessScopeGuide = function (options) {
        var openSettings = options.onSettings || function () { setDialog({ kind: "options", tab: "startup", focusAccess: true }); };
        return h("div", { className: "dfx-access-guide", role: "alert" },
          h("div", { className: "dfx-access-guide-icon", "aria-hidden": "true" }, glyph("shield", 20)),
          h("div", { className: "dfx-access-guide-copy" },
            h("div", { className: "dfx-access-guide-title" }, t(options.title)),
            h("p", { className: "dfx-access-guide-desc" }, t(options.desc)),
            h("p", { className: "dfx-access-guide-hint" }, t(options.hint)),
            h("div", { className: "dfx-access-guide-actions" },
              h("button", { type: "button", className: "dfx-pill dfx-pill--primary", onClick: openSettings }, t("前往访问范围设置")),
              h("button", { type: "button", className: "dfx-pill", onClick: options.onHome }, t("回到主目录")))));
      };
      var entries = allEntries;
      var body = null;
      if (status === "error" && errorCode === "outside-access-scope") {
        body = accessScopeGuide({
          title: "此目录不在默认访问范围内",
          desc: "默认可以访问主目录、DSH 已登记的工作区和回收站。要进入这里，请开启增强访问。",
          hint: "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后会自动重新加载此目录。",
          onHome: function () { load(null, undefined, "out"); },
        });
      } else if (status === "error") {
        body = h("div", { className: "dfx-notice dfx-notice--error" },
          tf("读取失败：{reason}", { reason: error || t("未知错误") }),
          h("button", {
            type: "button",
            className: "dfx-pill",
            onClick: function () { load(listing ? listing.path : remembered.path, undefined, "neutral"); },
          }, t("重试")));
      } else if (status === "loading" && !listing) {
        body = h("div", { className: "dfx-empty" }, t("正在加载…"));
      } else if (searchResult && searchResult.error) {
        body = h("div", { className: "dfx-notice dfx-notice--error" }, String(searchResult.error));
      } else if (searchResult && searchBusy && entries.length === 0) {
        body = h("div", { className: "dfx-empty" }, t("正在搜索…"));
      } else if (entries.length === 0) {
        var emptySearchCopy = searchMode === "content"
          ? (searchDeep ? tf("当前文件夹及子文件夹里没有文件内容匹配 “{q}”", { q: query.trim() }) : tf("当前文件夹里没有文件内容匹配 “{q}”", { q: query.trim() }))
          : (searchDeep ? tf("当前文件夹及子文件夹里没有文件名包含 “{q}” 的文件", { q: query.trim() }) : tf("当前文件夹里没有文件名包含 “{q}” 的文件", { q: query.trim() }));
        var emptySearchMeta = t("搜索范围") + " · " + (searchDeep ? t("包含子文件夹") : t("当前文件夹"))
          + "　·　" + t("搜索内容") + " · " + (searchMode === "content" ? t("文件内容") : t("文件名"));
        body = query.trim()
          ? h("div", { className: "dfx-search-empty" + (paneVisible ? " dfx-search-empty--guided" : "") },
            h("span", { className: "dfx-search-empty-icon" }, glyph("search", 22)),
            h("span", { className: "dfx-search-empty-title" }, paneVisible ? t("没有匹配项") : tf("没有找到“{q}”", { q: query.trim() })),
            h("span", { className: "dfx-search-empty-hint" }, paneVisible ? emptySearchCopy : t("换个关键词，或试试下面两种搜索")),
            paneVisible
              ? h("span", { className: "dfx-search-empty-meta" }, emptySearchMeta)
              : searchHintActions)
          : h("div", { className: "dfx-empty" }, t("此目录为空"));
      } else if (view === "icons") {
        /* Grid virtualisation: keep only the visible tile rows in the DOM. */
        var gridGap = 2;
        var tileW = 104;
        var tileH = 92;
        var gridCols = Math.max(1, Math.floor((viewportW - 24 + gridGap) / (tileW + gridGap)));
        var gridRows = Math.ceil(entries.length / gridCols);
        var tileRowH = tileH + gridGap;
        var firstGridRow = Math.min(Math.max(0, gridRows - 1), Math.max(0, Math.floor((scrollTop - 8) / tileRowH) - 2));
        var lastGridRow = Math.max(firstGridRow, Math.min(gridRows, Math.ceil((scrollTop - 8 + viewportH) / tileRowH) + 2));
        var gridSlice = entries.slice(firstGridRow * gridCols, lastGridRow * gridCols);
        body = h(Fragment, null,
          firstGridRow > 0 ? h("div", { key: "vg-top", className: "dfx-vspacer", style: { height: String(firstGridRow * tileRowH) + "px" } }) : null,
          gridSlice.map(function (entry) {
          var tileTitle = entryTitle(entry) || "";
          if (entry.name && tileTitle.indexOf(entry.name) !== 0) tileTitle = entry.name + (tileTitle ? "\n" + tileTitle : "");
          return h("div", {
            key: entry.path + (entry.hit ? ":" + String(entry.hit.line) : ""),
            "data-entry-path": entry.path,
            "data-entry-dir": entry.dir ? "1" : "",
            className: "dfx-tile" + (selectedPaths.indexOf(entry.path) !== -1 ? " dfx-tile--sel" : "") + (dropTarget === entry.path ? " dfx-drop-target" : ""),
            title: tileTitle,
            draggable: true,
            onDragStart: function (event) { startDrag(event, entry); },
            onClick: function (event) { if (entry.hit) { selectSearchHit(entry); return; } applyClick(entry, event); },
            onDoubleClick: function (event) { if (entry.hit) { openSearchHit(entry.hit); return; } openEntry(entry, event); },
            onContextMenu: function (event) { openRowMenu(event, entry); },
          },
            h("span", { className: "dfx-tile-icon" + (entry.dir ? " dfx-tile-icon--folder" : "") }, glyph(entryShape(entry), 44)),
            h("span", {
              className: "dfx-tile-name" + (entry.hidden ? " dfx-name-text--dim" : ""),
              title: entry.name,
            }, entry.hit ? highlightMatch(entry.name, query) : displayEntryName(entry)),
            gitBadge(entry),
            entry.hit ? h("span", { className: "dfx-tile-line", title: ":" + String(entry.hit.line || 0) }, ":" + String(entry.hit.line || 0)) : null);
        }),
          lastGridRow < gridRows ? h("div", { key: "vg-bot", className: "dfx-vspacer", style: { height: String((gridRows - lastGridRow) * tileRowH) + "px" } }) : null);
      } else if (view === "grouped") {
        var groups = [];
        var byKind = {};
        var groupedEntries = entries;
        groupedEntries.forEach(function (entry) {
          var key = entry.dir ? "folder" : entry.kind || "other";
          if (!byKind[key]) {
            byKind[key] = { kind: key, dir: !!entry.dir, entries: [], total: 0 };
            groups.push(byKind[key]);
          }
          byKind[key].entries.push(entry);
          if (!entry.dir && typeof entry.size === "number") byKind[key].total += entry.size;
        });
        var styleName = GROUP_STYLES.some(function (option) { return option.id === groupStyle; }) ? groupStyle : "card";
        var activeGroup = null;
        for (var gi = 0; gi < groups.length; gi += 1) {
          if (groups[gi].kind === groupFilter) activeGroup = groups[gi];
        }
        var shownGroups = activeGroup ? [activeGroup] : groups;
        var totalEntries = 0;
        for (var ti = 0; ti < groups.length; ti += 1) totalEntries += groups[ti].entries.length;
        var groupedTop = Math.max(0, scrollTop - 400);
        var groupedBottom = scrollTop + viewportH + 400;
        var groupedCursor = 46;
        body = h(Fragment, null,
          h("div", { className: "dfx-groupsum" },
            h("button", {
              type: "button",
              className: "dfx-kindtag dfx-kindtag--all" + (activeGroup ? "" : " dfx-kindtag--on"),
              onClick: function () { setGroupFilter(null); },
            },
              t("全部"),
              h("b", null, String(totalEntries))),
            groups.map(function (group) {
              var on = !!activeGroup && group.kind === activeGroup.kind;
              return h("button", {
                type: "button",
                key: "sum-" + group.kind,
                className: "dfx-kindtag"
                  + (on ? " dfx-kindtag--on" : "")
                  + (activeGroup && !on ? " dfx-kindtag--dim" : ""),
                style: { "--dfx-kind": kindColor(group.kind, group.dir) },
                "aria-pressed": on ? "true" : "false",
                onClick: function () { setGroupFilter(on ? null : group.kind); },
              },
                kindLabel({ dir: group.dir, kind: group.kind }),
                h("b", null, String(group.entries.length)));
            }),
            activeGroup
              ? h("span", { className: "dfx-groupsum-note" },
                tf("仅显示 {label} · {n} 项", {
                  label: kindLabel({ dir: activeGroup.dir, kind: activeGroup.kind }),
                  n: String(activeGroup.entries.length),
                }),
                h("button", {
                  type: "button",
                  className: "dfx-groupsum-clear",
                  onClick: function () { setGroupFilter(null); },
                }, t("显示全部")))
              : h("span", { className: "dfx-groupsum-note" }, tf("共 {n} 项", { n: String(totalEntries) }))),
          (function () {
            groupedTop = Math.max(0, scrollTop - 400);
            groupedBottom = scrollTop + viewportH + 400;
          })(),
          shownGroups.map(function (group) {
            /* Group virtualisation: far groups collapse to one spacer block. */
            var GROUP_HEAD_H = 40;
            var GROUP_PAD_H = 12;
            var GROUP_ROW_H = 30;
            var fullH = GROUP_HEAD_H + GROUP_PAD_H + group.entries.length * GROUP_ROW_H;
            var groupTop = groupedCursor;
            groupedCursor += fullH;
            if (groupTop + fullH < groupedTop || groupTop > groupedBottom) {
              return h("div", { key: "group-gap-" + group.kind, className: "dfx-vspacer", style: { height: String(fullH) + "px" } });
            }
            var localStart = Math.max(0, Math.floor((groupedTop - groupTop - GROUP_HEAD_H - 5) / GROUP_ROW_H) - 6);
            var localEnd = Math.min(group.entries.length, Math.ceil((groupedBottom - groupTop - GROUP_HEAD_H - 5) / GROUP_ROW_H) + 6);
            var color = kindColor(group.kind, group.dir);
            return h("details", {
              key: "group-" + group.kind,
              open: true,
              className: "dfx-group dfx-group--" + styleName,
              style: {
                "--dfx-kind": color,
                "--dfx-kind-soft": color + "14",
                "--dfx-kind-tint": color + "24",
              },
            },
              h("summary", { className: "dfx-group-head" },
                h("span", { className: "dfx-group-icon" }, glyph(entryShape({ dir: group.dir, kind: group.kind }), 16)),
                h("span", { className: "dfx-group-label" }, kindLabel({ dir: group.dir, kind: group.kind })),
                h("span", { className: "dfx-group-count" }, String(group.entries.length)),
                h("span", { className: "dfx-group-tail" },
                  totalEntries > 0
                    ? h("span", { className: "dfx-group-pct" }, tf("占全部 {pct}%", { pct: String(Math.round(group.entries.length * 100 / totalEntries)) }))
                    : null,
                  group.total ? h("span", { className: "dfx-group-total" }, formatSize(group.total)) : null,
                  h("span", { className: "dfx-group-caret" }, glyph("chevronDown", 12)))),
              h("div", { className: "dfx-group-body" },
                localStart > 0 ? h("div", { key: "gg-top", style: { height: String(localStart * GROUP_ROW_H) + "px" } }) : null,
                group.entries.slice(localStart, localEnd).map(function (entry) {
                  var letter = prefs.gitBadge === false ? null : gitLetter(entry);
                  return h(FileRow, {
                    key: entry.path + (entry.hit ? ":" + String(entry.hit.line) : ""),
                    entry: entry,
                    grouped: true,
                    selected: selectedPaths.indexOf(entry.path) !== -1,
                    drop: dropTarget === entry.path,
                    query: query,
                    title: entryTitle(entry),
                    displayName: displayEntryName(entry),
                    gitLetter: letter || "",
                    gitLabel: letter ? gitBadgeLabel(letter, entry) : "",
                    gitTitle: letter ? gitTitle(entry) : "",
                    snippet: hitSnippet(entry, "dfx-row-sub dfx-row-sub--full"),
                    actions: rowActionsRef,
                  });
                }),
                localEnd < group.entries.length ? h("div", { key: "gg-bot", style: { height: String((group.entries.length - localEnd) * GROUP_ROW_H) + "px" } }) : null));
          }));
      } else {
        /* Filename-first rows: two lines at density-specific fixed heights. */
        var rowH = prefs.density === "compact" ? 36 : prefs.density === "comfortable" ? 56 : 46;
        var totalRows = entries.length;
        var firstRow = Math.min(Math.max(0, totalRows - 1), Math.max(0, Math.floor(scrollTop / rowH) - 8));
        var lastRow = Math.max(firstRow, Math.min(totalRows, Math.ceil((scrollTop + viewportH) / rowH) + 8));
        var rowSlice = entries.slice(firstRow, lastRow);
        body = h(Fragment, null,
          firstRow > 0 ? h("div", { key: "vr-top", className: "dfx-vspacer", style: { height: String(firstRow * rowH) + "px" } }) : null,
          rowSlice.map(function (entry) {
          var letter = prefs.gitBadge === false ? null : gitLetter(entry);
          return h(FileRow, {
            key: entry.path + (entry.hit ? ":" + String(entry.hit.line) : ""),
            entry: entry,
            grouped: false,
            fileFirst: true,
            selected: selectedPaths.indexOf(entry.path) !== -1,
            drop: dropTarget === entry.path,
            query: query,
            title: entryTitle(entry),
            displayName: displayEntryName(entry),
            gitLetter: letter || "",
            gitLabel: letter ? gitBadgeLabel(letter, entry) : "",
            gitTitle: letter ? gitTitle(entry) : "",
            snippet: null,
            actions: rowActionsRef,
          });
        }),
          lastRow < totalRows ? h("div", { key: "vr-bot", className: "dfx-vspacer", style: { height: String((totalRows - lastRow) * rowH) + "px" } }) : null);
      }

      /**
       * Directories holding at least one changed file. Built once per decoration
       * map so a folder row costs a set lookup instead of a full scan.
       */
      /**
       * Git letter for one entry, when the folder belongs to a repository.
       * @param {object} entry - listing entry
       * @returns {string | null} decoration letter
       */
      function gitLetter(entry) {
        var map = gitMap && gitMap.entries;
        if (!map) return null;
        var letter = map[entry.path];
        if (letter === "untracked" && prefs.gitUntracked === false) return null;
        if (letter) return letter;
        // a folder counts as changed when anything below it is
        if (entry.dir && prefs.gitDirCounts === false) return null;
        return gitDirs.has(entry.path) ? "dir" : null;
      }

      /**
       * Tooltip text explaining the git decoration.
       * @param {object} entry - listing entry
       * @returns {string} title
       */
      function gitTitle(entry) {
        var letter = gitLetter(entry);
        if (!letter) return "";
        if (letter === "dir") {
          var count = gitDirCounts.get(entry.path) || 0;
          return count ? tf("此文件夹内有 {n} 处改动", { n: String(count) }) : t("此文件夹内有改动");
        }
        var names = { M: t("已修改"), A: t("已暂存"), D: t("已删除"), R: t("已重命名"), untracked: t("未跟踪"), conflict: t("合并冲突") };
        return names[letter] || t("已修改");
      }

      /**
       * Row tooltip: the git state plus the original location of recycled items.
       * @param {object} entry - listing entry
       * @returns {string} title text
       */
      /** File name as shown in lists: the extension can be hidden in settings. */
      function displayEntryName(entry) {
        if (!entry) return "";
        if (entry.dir || entry.hit || prefs.hideExtensions !== true) return entry.name || "";
        var name = String(entry.name || "");
        var dot = name.lastIndexOf(".");
        return dot > 0 ? name.slice(0, dot) : name;
      }

      function entryTitle(entry) {
        var base = gitTitle(entry) || (entry && entry.name ? entry.name : "");
        if (!entry || !entry.recycled || !entry.originalPath) return base;
        var when = entry.deletedAt ? t("删除于") + " " + String(entry.deletedAt).slice(0, 10) + " · " : "";
        return base + "\n" + when + t("原位置") + "：" + entry.originalPath;
      }

      /**
       * Small coloured dot that carries the git decoration.
       * @param {object} entry - listing entry
       * @returns {object | null} element
       */
      function gitBadgeLabel(letter, entry) {
        if (letter === "untracked") return "U";
        if (letter === "conflict") return "!";
        if (letter === "dir") return String(gitDirCounts.get(entry.path) || "") || "\u00b7";
        return letter || "\u00b7";
      }

      function gitBadge(entry) {
        if (prefs.gitBadge === false) return null;
        var letter = gitLetter(entry);
        if (!letter) return null;
        var label = gitBadgeLabel(letter, entry);
        return h("span", { className: "dfx-git dfx-git--" + letter, title: gitTitle(entry), "aria-label": gitTitle(entry) }, label);
      }

      /**
       * Start dragging one entry: pasting its path as text is what the composer
       * understands, so a drop lands as an @ mention.
       * @param {DragEvent} event - drag start
       * @param {object} entry - listing entry
       * @returns {void}
       */
      function startDrag(event, entry) {
        if (!event || !event.dataTransfer) return;
        // dragging one row of a multi-selection carries the whole selection
        var chosen = selectionEntries();
        var inSelection = chosen.some(function (row) { return row.path === entry.path; });
        if (!inSelection) chosen = [entry];
        setDragEntries(chosen);
        setDropHot(false);
        var mention = "@" + entry.path + (entry.dir ? "/" : "") + " ";
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData("text/plain", mention);
        if (chosen.length === 1 && !chosen[0].dir) {
          // Chromium understands DownloadURL, so dropping outside the browser
          // (Finder, Explorer) saves the original bytes.
          try {
            var origin = typeof location !== "undefined" && location.origin ? location.origin : "";
            event.dataTransfer.setData("DownloadURL",
              "application/octet-stream:" + chosen[0].name + ":" + origin + API + "/raw?path=" + encodeURIComponent(chosen[0].path));
          } catch (ignored) { /* the drop is simply a copy of the path text */ }
        }
        event.dataTransfer.setData("application/x-dsh-file-explorer", JSON.stringify({
          path: entry.path,
          dir: !!entry.dir,
          name: entry.name,
          entries: chosen.map(function (row) { return { path: row.path, dir: !!row.dir, name: row.name }; }),
        }));
      }

      /** End a drag: the strip and its highlight go away. */
      function endDrag() {
        setDragEntries(null);
        setDropHot(false);
      }

      /**
       * Enter edit mode for a text preview.
       * @param {object} entry - file entry
       * @param {object} payload - preview payload (text + stat fields)
       * @returns {void}
       */
      function startEditing(entry, payload) {
        setEditorConflict(null);
        var text = payload.text || "";
        if (/\.json$/i.test(entry.name || "")) {
          // Open in the formatted, highlighted editing view.
          try {
            text = JSON.stringify(JSON.parse(text), null, 2) + "\n";
          } catch (error) { /* keep the raw text when it is not valid JSON */ }
          setJsonRaw(false);
          jsonEditRef.current = { text: text, rev: jsonEditRef.current.rev + 1 };
        }
        setEditor({ entry: entry, text: text, mtime: payload.mtime, size: payload.size, version: payload.version || null });
      }

      /**
       * Leave edit mode, discarding the draft.
       * @returns {void}
       */
      function cancelEditing() {
        setEditor(null);
      }

      /**
       * Save the draft. If the file changed on disk since it was opened, ask
       * before overwriting it.
       * @param {boolean} overwrite - skip the out-of-date check
       * @returns {void}
       */
      function saveEditing(overwrite) {
        if (!editor) return;
        var current = editor;
        var run = function () {
          apiWrite(current.entry.path, current.text, overwrite ? null : current.version).then(function (result) {
            if (!result.ok) {
              var message = t((result.body && result.body.message) || "保存失败");
              if (!overwrite && String(message).indexOf("修改") !== -1) {
                setEditorConflict(message);
                return;
              }
              notify(message, "error");
              return;
            }
            setEditorConflict(null);
            notify(t("已保存"), "info");
            setEditor(null);
            openPreview(current.entry);
            var listingNow = listingRef.current;
            if (listingNow) load(listingNow.path, current.entry.path, "neutral");
          }, function () { notify(t("保存失败"), "error"); });
        };
        // The host holds the version guard: a stale write answers 409 and the
        // editor shows an inline "reload / overwrite" banner instead of a
        // second confirmation dialog.
        run();
      }

      /** The editor pane: textarea plus dirty marker and save controls. */
      function editorPane() {
        if (!editor) return null;
        var dirty = editor.text !== (preview && preview.body && preview.body.text !== undefined ? preview.body.text : editor.text);
        var jsonDraft = !!(preview && preview.kind === "json");
        var gutter = null;
        if (jsonDraft && !jsonRaw) {
          var numbers = [];
          var count = lineCountOf(editor.text);
          for (var i = 1; i <= count; i += 1) numbers.push(h("div", { key: "n" + i }, String(i)));
          gutter = h("div", { className: "dfx-editor-gutter", "aria-hidden": "true" }, numbers);
        }
        return h("div", { className: "dfx-editor" },
          editorConflict
            ? h("div", { className: "dfx-editor-conflict" },
              h("span", null, editorConflict),
              h("span", { style: { flex: "1 1 auto" } }),
              h("button", { type: "button", className: "dfx-pill", onClick: function () { setEditorConflict(null); cancelEditing(); if (preview && preview.entry) openPreview(preview.entry); } }, t("重新加载")),
              h("button", { type: "button", className: "dfx-pill dfx-pill--warn", onClick: function () { setEditorConflict(null); saveEditing(true); } }, t("覆盖保存")))
            : null,
          h("div", { className: "dfx-editor-body" + (jsonDraft && !jsonRaw ? " dfx-editor-body--json" : "") },
            gutter,
            jsonDraft && !jsonRaw
              ? h("pre", {
                key: "json-edit-" + String(jsonEditRef.current.rev),
                className: "dfx-json-edit" + (jsonRaw ? " dfx-json-edit--wrap" : ""),
                contentEditable: true,
                suppressContentEditableWarning: true,
                spellCheck: false,
                dangerouslySetInnerHTML: { __html: jsonEditHtml(jsonEditRef.current.text || editor.text) },
                onScroll: function (event) {
                  var node = event.currentTarget.parentElement ? event.currentTarget.parentElement.querySelector(".dfx-editor-gutter") : null;
                  if (node) node.scrollTop = event.currentTarget.scrollTop;
                },
                onInput: function (event) {
                  var next = event.currentTarget.textContent;
                  setEditor(function (previous) { return previous ? { entry: previous.entry, text: next, mtime: previous.mtime, size: previous.size, version: previous.version } : previous; });
                },
              })
              : h("textarea", {
                value: editor.text,
                spellCheck: false,
                onKeyDown: function (event) {
                  if ((event.metaKey || event.ctrlKey) && (event.key === "s" || event.key === "S")) {
                    event.preventDefault();
                    event.stopPropagation();
                    saveEditing(false);
                  }
                },
                onChange: function (event) {
                  var next = event.target.value;
                  setEditor(function (previous) { return previous ? { entry: previous.entry, text: next, mtime: previous.mtime, size: previous.size, version: previous.version } : previous; });
                },
              })),
          h("div", { className: "dfx-editor-bar" },
            dirty ? h("span", { className: "dfx-dirty" }) : null,
            h("span", { className: "dfx-editor-state" }, dirty ? t("未保存") : t("已保存")),
            h("span", { className: "dfx-meta-sep" }),
            h("span", { className: "dfx-editor-stat" }, tf("{n} 行", { n: String(lineCountOf(editor.text)) })),
            h("span", { className: "dfx-kbd" }, IS_MAC ? "⌘S" : "Ctrl+S"),
            h("span", { style: { flex: "1 1 auto" } }),
            h("button", { type: "button", className: "dfx-pill", onClick: cancelEditing }, t("取消")),
            h("button", { type: "button", className: "dfx-pill dfx-pill--primary", onClick: function () { saveEditing(false); } }, t("保存"))));
      }

      /** Header for the unified preview + attributes pane. */
      var paneHeader = function (entry) {
        return h("div", { className: "dfx-preview-head" },
          h("span", { className: "dfx-name-icon" }, glyph(entry ? entryShape(entry) : "file", 16)),
          h("span", { className: "dfx-preview-title" }, entry ? entry.name : t("详情")));
      };

      /** All property rows for the unified preview; the first three are the default summary. */
      var previewPropRows = function (data, entry) {
        var recycled = Boolean(entry && entry.recycled && entry.originalPath);
        var rows = [
          { key: t("类型"), icon: "tag", value: kindLabel({ dir: data.dir, kind: data.kind }) },
          { key: t("大小"), icon: "infoSize", value: data.dir ? (data.items === null ? "—" : tf("{n} 项", { n: data.items })) : formatSize(data.size) },
          { key: t("位置"), icon: "infoPlace", value: recycled ? entry.originalPath : data.parent, wide: true },
          { key: t("创建时间"), icon: "infoBorn", value: formatDate(data.birthtime) },
          { key: t("修改时间"), icon: "infoTime", value: formatDate(data.mtime) },
          { key: t("最近访问"), icon: "eye", value: formatDate(data.atime) },
          { key: t("权限"), icon: "infoAcl", value: data.mode + " · " + data.modeOctal },
        ];
        if (recycled && entry.deletedAt) rows.push({ key: t("删除时间"), icon: "trash", value: formatDate(Date.parse(entry.deletedAt)) });
        var gitState = entry ? gitTitle(entry) : "";
        var gitLetterNow = entry ? gitLetter(entry) : null;
        if (gitState) rows.push({
          key: t("Git状态"),
          icon: "gitState",
          value: h("span", { className: "dfx-info-git" },
            gitLetterNow ? h("span", { className: "dfx-git dfx-git--" + gitLetterNow }, gitBadgeLabel(gitLetterNow, entry)) : null,
            h("span", null, gitState)),
        });
        if (data.link) rows.push({ key: t("符号链接"), icon: "link", value: t("是") });
        return rows;
      };

      /** The property block: a compact type/size/location summary with a 展开全部 toggle. */
      var previewProperties = function (entry) {
        if (!entry) return null;
        var info = details && details.entry && details.entry.path === entry.path && details.body ? details.body : null;
        if (!info) return null;
        var allRows = previewPropRows(info, entry);
        var visibleRows = propsExpanded ? allRows : allRows.slice(0, 3);
        return h("section", { className: "dfx-preview-props", "aria-label": t("属性") },
          h("div", { className: "dfx-preview-props-head" },
            h("span", { className: "dfx-preview-props-title" }, t("属性")),
            allRows.length > 3
              ? h("button", {
                type: "button", className: "dfx-props-toggle",
                "aria-expanded": propsExpanded ? "true" : "false",
                onClick: function () { setPropsExpanded(function (value) { return !value; }); },
              }, propsExpanded ? t("收起") : t("展开全部"), glyph("chevronDown", 12))
              : null),
          h("dl", { className: "dfx-props-grid" }, visibleRows.map(function (row) {
            return h("div", { key: row.key, className: "dfx-prop-item" + (row.wide ? " dfx-prop-item--wide" : "") },
              h("dt", { className: "dfx-prop-label" }, glyph(row.icon, 12), h("span", null, row.key)),
              h("dd", { className: "dfx-prop-value" }, row.value));
          })));
      };

      /** Copy-path, reveal and hand-off actions for the unified pane. */
      var paneFooter = function (entry) {
        if (!entry) return null;

        return h("div", { className: "dfx-preview-foot" },
          h("button", { type: "button", className: "dfx-pill dfx-pill--primary dfx-preview-attach", onClick: function () { if (entry.dir) quoteToSession(entry); else attachToSession(entry); } },
            glyph(entry.dir ? "at" : "clip", 12), t(entry.dir ? "引用到输入框" : "添加到会话")),
          remoteMode ? null : h("button", { type: "button", className: "dfx-pill", onClick: function () { revealPath(entry.path); } },
            glyph("reveal", 12), t("在访达中显示")),
          h("button", { type: "button", className: "dfx-pill", onClick: function () { copyText(entry.path, t("已复制路径")); } },
            glyph("copy", 12), t("复制路径")));
      };

      var selectionEntriesNow = selectionEntries();
      var selectionCount = selectionEntriesNow.length;
      var hasSelection = selectionCount > 0;
      var selectionBytes = selectionEntriesNow.reduce(function (total, entry) {
        return entry.dir ? total : total + (entry.size || 0);
      }, 0);
      var sortName = sort === "size" ? t("大小")
        : sort === "mtime" ? t("修改日期")
        : sort === "birthtime" ? t("创建日期")
        : sort === "atime" ? t("最近访问")
        : sort === "type" ? t("类型")
        : t("名称");

      /** Fold one JSON branch in or out. */
      var toggleJson = function (path, open) {
        setJsonOpen(function (previous) {
          var next = Object.assign({}, previous);
          next[path] = open;
          return next;
        });
      };

      /** Fold or unfold the branch that opens on one line. */
      var toggleFold = function (line, open) {
        setJsonOpen(function (previous) {
          var next = Object.assign({}, previous);
          next[line] = open;
          return next;
        });
      };

      /** One parsed JSON document, pretty-printed with line numbers and folding. */
      /** Source mode keeps the draft as-is; formatted mode re-indents it. */
      function rewriteJsonDraft(kind) {
        if (!editor) return;
        if (kind === "raw") {
          setJsonRaw(true);
          return;
        }
        var parsed = null;
        try { parsed = JSON.parse(editor.text); } catch (error) {
          notify(t("不是合法的 JSON，无法格式化"), "error");
          return;
        }
        var next = JSON.stringify(parsed, null, 2) + "\n";
        setEditor(function (previous) { return previous ? { entry: previous.entry, text: next, mtime: previous.mtime, size: previous.size, version: previous.version } : previous; });
        setJsonRaw(false);
        jsonEditRef.current = { text: next, rev: jsonEditRef.current.rev + 1 };
        notify(t("已格式化为可编辑文本"), "info");
      }

      var jsonPane = function (text) {
        var parsed = null;
        var failure = null;
        try {
          parsed = JSON.parse(String(text || "").trim() || "null");
        } catch (error) {
          failure = String((error && error.message) || error);
        }
        if (failure) {
          return h("div", { className: "dfx-json" },
            h("div", { className: "dfx-notice dfx-notice--warn" }, tf("不是合法的 JSON：{reason}", { reason: failure })),
            h("pre", { className: "dfx-pre" }, text));
        }
        var punct = function (value) { return { kind: "punct", text: value }; };
        var source = jsonSourceOf(parsed, 4000);
        var isFolded = function (line) { return jsonOpen[line] === false; };
        var rows = [];
        var skipTo = -1;
        source.lines.forEach(function (line, index) {
          if (index <= skipTo) return;
          var hasFold = line.end !== undefined;
          var folded = hasFold && isFolded(index);
          if (folded) skipTo = line.end;
          var tokens = folded ? line.tokens.concat([punct(" … "), punct(line.tail)]) : line.tokens;
          rows.push(h("div", {
            key: "l" + index,
            className: "dfx-json-line" + (folded ? " dfx-json-line--folded" : ""),
          },
            h("span", { className: "dfx-json-gutter" },
              hasFold
                ? h("button", {
                  type: "button",
                  className: "dfx-json-fold",
                  "aria-label": folded ? t("展开") : t("折叠"),
                  "aria-expanded": folded ? "false" : "true",
                  onClick: function () { toggleFold(index, folded); },
                }, h("span", { className: "dfx-json-chevron" + (folded ? "" : " dfx-json-chevron--open") }))
                : h("span", { className: "dfx-json-fold dfx-json-fold--none" }),
              h("span", { className: "dfx-json-no" }, String(index + 1))),
            h("span", {
              className: "dfx-json-code",
              style: {
                paddingLeft: (line.depth * 18) + "px",
                backgroundSize: line.depth ? (line.depth * 18) + "px 100%" : "0 0",
              },
            }, tokens.map(function (token, tokenIndex) {
              return h("span", { key: "t" + tokenIndex, className: "dfx-json-" + token.kind, title: token.full }, token.text);
            }))));
        });
        return h("div", { className: "dfx-json" },
          h("div", { className: "dfx-json-tools" },
            h("button", { type: "button", className: "dfx-json-tool", onClick: function () { copyText(text, t("已复制 JSON")); } }, t("复制")),
            h("button", { type: "button", className: "dfx-json-tool", onClick: function () { setJsonOpen({}); } }, t("展开全部")),
            h("button", {
              type: "button",
              className: "dfx-json-tool",
              onClick: function () {
                var next = {};
                source.folds.forEach(function (line) { next[line] = false; });
                setJsonOpen(next);
              },
            }, t("折叠全部"))),
          h("div", { className: "dfx-json-body" }, rows),
          source.truncated
            ? h("div", { className: "dfx-json-note" }, tf("只显示前 {n} 行，其余未展开。", { n: String(source.lines.length) }))
            : null);
      };

      previewPathRef.current = preview && preview.entry && !preview.entry.dir ? preview.entry.path : null;

      /** Prefetch the selected image so opening the preview feels instant. */
      useEffect(function () {
        if (!paneVisible || !selected || selected.dir) return undefined;
        if (previewKindOf(selected) !== "image") return undefined;
        var timer = setTimeout(function () {
          var image = new Image();
          image.decoding = "async";
          image.src = API + "/raw?path=" + encodeURIComponent(selected.path) + "&v=" + rawCacheBustRef.current;
        }, 250);
        return function () { clearTimeout(timer); };
      }, [paneVisible, selected && selected.path]);
      /** Directory preview: show a cover image and a short strip of child images. */
      useEffect(function () {
        if (!paneVisible || !paneEntry || !paneEntry.dir) {
          setFolderPreview(null);
          setFolderPreviewPick(0);
          return undefined;
        }
        var cancelled = false;
        setFolderPreview(null);
        setFolderPreviewPick(0);
        if (listing && listing.path === paneEntry.path) {
          setFolderPreview(folderGalleryImages(listing.entries || []));
          return undefined;
        }
        apiGet("/list", { path: paneEntry.path, meta: "0" }).then(function (result) {
          if (cancelled) return;
          var list = (result && result.body && result.body.entries) || [];
          setFolderPreview(folderGalleryImages(list));
        }, function () { if (!cancelled) setFolderPreview([]); });
        return function () { cancelled = true; };
      }, [paneVisible, paneEntry && paneEntry.path, paneEntry && paneEntry.dir, listing]);

      // A fresh preview starts with the compact property summary.
      useEffect(function () { setPropsExpanded(false); }, [paneEntry && paneEntry.path]);

      // With the pane switched on, show the first entry until the user picks
      // one: the pane then follows clicks, never a right-click.
      useEffect(function () {
        if (!paneVisible || paneEntry || query.trim()) return;
        if (rows && rows.length > 0) fillPane(rows[0]);
      }, [paneVisible, paneEntry, rows && rows.length, query]);
      var paneShown = paneEntry;
      var editingHere = !!(paneShown && editor && editor.entry && editor.entry.path === paneShown.path);
      var previewPane = null;
      if (!paneVisible) {
        previewPane = null;
      } else if (query.trim() && !paneShown) {
        previewPane = h("div", { className: "dfx-preview dfx-preview--unified dfx-search-preview" },
          h("div", { className: "dfx-preview-head" },
            h("span", { className: "dfx-name-icon" }, glyph("search", 16)),
            h("span", { className: "dfx-preview-title" }, t("搜索"))),
          h("div", { className: "dfx-preview-body dfx-search-preview-body" + (entries.length === 0 && !searchBusy ? " dfx-search-preview-body--empty" : "") },
            h("div", { className: "dfx-search-guide" + (entries.length === 0 && !searchBusy ? " dfx-search-guide--empty" : "") },
              entries.length === 0 && !searchBusy
                ? searchGuideEmpty
                : h(Fragment, null,
                  h("span", { className: "dfx-search-guide-icon" }, glyph("search", 28)),
                  h("b", { className: "dfx-search-guide-title" }, searchBusy && entries.length === 0
                    ? t("正在搜索…")
                    : tf("{n} 个结果", { n: String(entries.length) })),
                  h("p", { className: "dfx-search-guide-text" },
                    searchMode === "content" ? t("正在搜索文件内容") : searchDeep ? t("正在子文件夹中查找文件名") : t("正在当前文件夹中查找文件名")),
                  h("div", { className: "dfx-search-guide-chips" },
                    h("span", null, t("搜索范围") + " · " + (searchDeep ? t("包含子文件夹") : t("当前文件夹"))),
                    h("span", null, t("搜索内容") + " · " + (searchMode === "content" ? t("文件内容") : t("文件名")))),
                  h("button", {
                    type: "button", className: "dfx-pill",
                    onClick: function () { setQuery(""); },
                  }, t("清除搜索"))))));
      } else if (paneShown && paneShown.dir) {
        var galleryPhotos = Array.isArray(folderPreview) ? folderPreview : [];
        var galleryIndex = Math.min(folderPreviewPick, Math.max(0, galleryPhotos.length - 1));
        var galleryPick = galleryPhotos[galleryIndex] || null;
        var galleryCover = galleryPick
          ? h("div", { className: "dfx-preview-gallery-cover" },
              h("img", { src: API + "/raw?path=" + encodeURIComponent(galleryPick.path) + "&v=" + rawCacheBustRef.current, alt: galleryPick.name, loading: "eager", decoding: "async" }))
          : null;
        var galleryThumbs = galleryPhotos.length > 1
          ? h("div", { className: "dfx-preview-gallery-thumbs" }, galleryPhotos.map(function (photo, index) {
              return h("button", {
                key: photo.path, type: "button",
                className: "dfx-preview-gallery-thumb" + (index === galleryIndex ? " is-on" : ""),
                title: photo.name, "aria-label": photo.name,
                "aria-pressed": index === galleryIndex ? "true" : "false",
                onClick: function () { setFolderPreviewPick(index); },
              }, h("img", { src: API + "/raw?path=" + encodeURIComponent(photo.path) + "&v=" + rawCacheBustRef.current, alt: "", loading: "lazy", decoding: "async" }));
            }))
          : null;
        var galleryContent = galleryPick
          ? h("div", { className: "dfx-preview-gallery" }, galleryCover, galleryThumbs)
          : h("div", { className: "dfx-preview-placeholder", style: { "--dfx-kind": "var(--dsw-alias-label-brand, #4b7bec)" } },
              h("span", { className: "dfx-preview-placeholder-icon dfx-name-icon dfx-name-icon--folder" }, glyph(entryShape(paneShown), 64)),
              folderPreview === null ? null : h("span", { className: "dfx-preview-placeholder-text" }, t("没有图片预览")));
        previewPane = h("div", { className: "dfx-preview dfx-preview--unified" },
          paneHeader(paneShown),
          h("div", { className: "dfx-preview-body" }, galleryContent),
          editingHere ? null : previewProperties(paneShown),
          paneFooter(paneShown));
      } else if (preview || previewStatus === "loading") {
        var meta = null;
        var inner = null;
        if (previewStatus === "loading") {
          inner = h("div", { className: "dfx-empty" }, t("正在打开…"));
        } else if (preview && preview.code === "outside-access-scope") {
          inner = accessScopeGuide({
            title: "此文件不在默认访问范围内",
            desc: "默认可以访问主目录、DSH 已登记的工作区和回收站。要打开它，请开启增强访问。",
            hint: "前往「启动与恢复 → 文件访问范围」开启增强访问；增强访问仍受系统权限限制，开启后会自动重新预览此文件。",
            onHome: function () { load(null, undefined, "out"); },
          });
        } else if (previewStatus === "error" || (preview && preview.error)) {
          inner = h("div", { className: "dfx-notice dfx-notice--error" }, tf("无法预览：{reason}", { reason: preview && preview.error ? preview.error : t("未知错误") }));
        } else if (preview && preview.body) {
          var payload = preview.body;
          var rawUrl = API + "/raw?path=" + encodeURIComponent(preview.entry.path) + "&v=" + rawCacheBustRef.current;
          var renderAs = preview.kind || payload.kind;
          // Binary files also land in the "text" fallback; never let the editor
          // write them back, it would corrupt the bytes it cannot round-trip.
          var BINARY_NAME = /\.(zip|gz|tgz|tar|bz2|xz|7z|rar|dmg|pkg|exe|bin|iso|class|jar|woff2?|ttf|otf|eot|ico|icns|mp[34]|m4a|wav|flac|ogg|mov|avi|mkv|psd|ai|sketch|sqlite|db)$/i;
          var canEdit = (renderAs === "text" || renderAs === "markdown" || renderAs === "csv" || renderAs === "json") && !BINARY_NAME.test(preview.entry.name);
          var textKind = renderAs === "text" || renderAs === "markdown" || renderAs === "csv" || renderAs === "json";
          var lineCount = textKind ? lineCountOf(payload.text) : 0;
          // Size, date and MIME now live in the unified properties block; keep only
          // a slim line-count/controls strip above the content when there is one.
          var metaFacts = [];
          if (lineCount) metaFacts.push({ text: tf("{n} 行", { n: String(lineCount) }) });
          meta = h("div", { className: "dfx-preview-meta" },
            metaFacts.map(function (fact, index) {
              return [
                index ? h("span", { key: "sep" + index, className: "dfx-meta-sep" }) : null,
                h("span", {
                  key: "fact" + index,
                  className: "dfx-meta-item" + (fact.mime ? " dfx-meta-item--mime" : ""),
                  title: fact.mime ? fact.text : undefined,
                }, fact.text),
              ];
            }),
            previewStale
              ? h("button", {
                type: "button",
                className: "dfx-pill dfx-pill--warn",
                title: t("文件在打开后被修改，重新加载后继续编辑"),
                onClick: function () { openPreview(preview.entry); },
              }, t("已变更 · 重新加载"))
              : null,
            renderAs === "json"
              ? h("div", { className: "dfx-seg", role: "group", "aria-label": t("JSON 视图") },
                h("button", {
                  type: "button",
                  className: "dfx-seg-btn" + (jsonRaw ? "" : " dfx-seg-btn--on"),
                  "aria-pressed": jsonRaw ? "false" : "true",
                  title: t("格式化：两空格缩进，仍然可以编辑"),
                  onClick: function () {
                    if (editor && editor.entry.path === preview.entry.path) { rewriteJsonDraft("pretty"); return; }
                    setJsonRaw(false);
                  },
                }, t("格式化")),
                h("button", {
                  type: "button",
                  className: "dfx-seg-btn" + (jsonRaw ? " dfx-seg-btn--on" : ""),
                  "aria-pressed": jsonRaw ? "true" : "false",
                  title: t("源码：纯文本编辑"),
                  onClick: function () {
                    if (editor && editor.entry.path === preview.entry.path) { rewriteJsonDraft("raw"); return; }
                    setJsonRaw(true);
                  },
                }, t("源码")))
              : null,
            canEdit && !(editor && editor.entry.path === preview.entry.path)
              ? h("button", {
                type: "button",
                className: "dfx-pill",
                title: IS_MAC ? "⌘E" : "Ctrl+E",
                onClick: function () { startEditing(preview.entry, payload); },
              }, glyph("pencil", 12), t("编辑"))
              : null);
          if (!metaFacts.length && !previewStale && renderAs !== "json" && !(canEdit && !(editor && editor.entry.path === preview.entry.path))) meta = null;
          if (canEdit && editor && editor.entry.path === preview.entry.path) {
            inner = editorPane();
          } else if (renderAs === "text") {
            inner = h("pre", { className: "dfx-pre" }, payload.text);
          } else if (renderAs === "markdown") {
            inner = h("div", { className: "dfx-md" }, renderMarkdown(payload.text, h, parentOf(preview.entry.path)));
          } else if (renderAs === "json") {
            inner = jsonRaw ? h("pre", { className: "dfx-pre" }, payload.text) : jsonPane(payload.text);
          } else if (renderAs === "csv") {
            var tableRows = parseDelimited(payload.text, preview.entry.name.slice(-4).toLowerCase() === ".tsv" ? "\t" : ",");
            inner = tableRows.length === 0
              ? h("div", { className: "dfx-empty" }, t("此目录为空"))
              : h("div", { className: "dfx-tablewrap" }, h("table", { className: "dfx-table" },
                  h("tbody", null, tableRows.map(function (cells, rowIndex) {
                    return h("tr", { key: "row" + rowIndex }, cells.map(function (cell, cellIndex) {
                      return rowIndex === 0
                        ? h("th", { key: "c" + cellIndex }, cell)
                        : h("td", { key: "c" + cellIndex }, cell);
                    }));
                  }))));
          } else if (renderAs === "doc") {
            var docData = preview.doc || { blocks: [] };
            inner = h("div", { className: "dfx-doc" },
              docData.blocks.map(function (block, index) {
                if (block.type === "table") {
                  return h("div", { key: "doc" + index, className: "dfx-tablewrap" },
                    h("table", { className: "dfx-table" },
                      h("tbody", null, (block.rows || []).map(function (cells, rowIndex) {
                        return h("tr", { key: "drow" + rowIndex }, (cells || []).map(function (cell, cellIndex) {
                          return rowIndex === 0
                            ? h("th", { key: "dc" + cellIndex }, cell)
                            : h("td", { key: "dc" + cellIndex }, cell);
                        }));
                      }))));
                }
                if (block.type === "li") {
                  return h("div", { key: "doc" + index, className: "dfx-doc-li" }, block.text);
                }
                if (block.type === "h1" || block.type === "h2" || block.type === "h3" || block.type === "h4") {
                  var level = block.type.charAt(1);
                  return h("div", { key: "doc" + index, className: "dfx-doc-h dfx-doc-h" + level }, block.text);
                }
                return h("p", { key: "doc" + index, className: "dfx-doc-p" }, block.text);
              }),
              docData.truncated ? h("div", { className: "dfx-preview-hint" }, tf("仅显示前 {n} 段", { n: docData.maxBlocks })) : null);
          } else if (renderAs === "sheet") {
            var book = preview.sheet || { sheets: [] };
            var sheet = book.sheets[activeSheet] || book.sheets[0] || { name: "", rows: [] };
            inner = h("div", { className: "dfx-sheet" },
              book.sheets.length > 1
                ? h("div", { className: "dfx-sheet-tabs" }, book.sheets.map(function (item, index) {
                    return h("button", {
                      key: "sheet" + index,
                      type: "button",
                      className: "dfx-sheet-tab" + (index === activeSheet ? " dfx-sheet-tab--active" : ""),
                      "aria-pressed": index === activeSheet ? "true" : "false",
                      onClick: function () { setActiveSheet(index); },
                    }, item.name);
                  }))
                : null,
              h("div", { className: "dfx-tablewrap" },
                h("table", { className: "dfx-table" },
                  h("tbody", null, sheet.rows.map(function (cells, rowIndex) {
                    return h("tr", { key: "srow" + rowIndex }, cells.map(function (cell, cellIndex) {
                      return rowIndex === 0
                        ? h("th", { key: "sc" + cellIndex }, cell)
                        : h("td", { key: "sc" + cellIndex }, cell);
                    }));
                  })))),
              book.truncated ? h("div", { className: "dfx-preview-hint" }, tf("仅显示前 {n} 行", { n: book.maxRows })) : null);
          } else if (renderAs === "image") {
            inner = h("img", { className: "dfx-image", src: rawUrl, alt: preview.entry.name, loading: "lazy", decoding: "async" });
          } else if (renderAs === "pdf") {
            inner = h("div", { className: "dfx-embed" },
              h("embed", { type: "application/pdf", src: rawUrl, title: preview.entry.name }));
          } else if (renderAs === "audio") {
            inner = h("audio", { className: "dfx-media", controls: true, src: rawUrl }, null);
          } else if (renderAs === "video") {
            inner = h("video", { className: "dfx-media", controls: true, src: rawUrl }, null);

          } else if (payload.kind === "too-large") {
            inner = h("div", { className: "dfx-preview-placeholder", style: { "--dfx-kind": kindColor(preview.entry.kind, preview.entry.dir) } },
              h("span", { className: "dfx-preview-placeholder-icon" }, glyph(entryShape(preview.entry), 64)),
              h("span", { className: "dfx-preview-placeholder-text" }, t("文件过大，未生成预览")));
          } else {
            inner = h("div", { className: "dfx-preview-placeholder", style: { "--dfx-kind": kindColor(preview.entry.kind, preview.entry.dir) } },
              h("span", { className: "dfx-preview-placeholder-icon" }, glyph(entryShape(preview.entry), 64)),
              h("span", { className: "dfx-preview-placeholder-text" }, t("不支持的预览文件")));
          }
        }

        previewPane = h("div", { className: "dfx-preview dfx-preview--unified" },
          paneHeader(paneShown),
          editingHere ? null : meta,
          h("div", { className: "dfx-preview-body" + (renderAs === "image" ? " dfx-preview-body--image" : "") }, inner),
          editingHere ? null : previewProperties(paneShown),
          paneFooter(paneShown));
      }

      useLayoutEffect(function () {
        if (!menu || !menuRef.current) {
          setMenuBox(null);
          return;
        }
        var node = menuRef.current;
        var rect = node.getBoundingClientRect();
        var vw = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var vh = (typeof window !== "undefined" && window.innerHeight) || 800;
        var margin = 8;
        // Keep a small gap from the pointer so the cursor never sits on the menu.
        var gapX = 12;
        var gapY = 8;
        var left = menu.x + gapX;
        if (left + rect.width > vw - margin) left = menu.x - rect.width - gapX;
        left = Math.max(margin, Math.min(left, Math.max(margin, vw - rect.width - margin)));
        var height = rect.height;
        var below = menu.y + gapY;
        var above = menu.y - height - gapY;
        var top;
        var room = vh - margin * 2;
        if (height > room * 0.7) {
          // A tall menu cannot sit next to the cursor without looking lopsided:
          // centre it in the window so both edges stay comfortable.
          top = Math.round((vh - height) / 2);
        } else if (below + height <= vh - margin) {
          top = below;
        } else if (above >= margin) {
          top = above;
        } else {
          top = menu.y - Math.round(height / 2);
        }
        top = Math.max(margin, Math.min(top, Math.max(margin, vh - height - margin)));
        var maxHeight = height > vh - margin * 2 ? vh - margin * 2 : vh - top - margin;
        setMenuBox({ left: left, top: top, maxHeight: Math.max(120, Math.floor(maxHeight)) });
      }, [menu, menuItems]);

      var menuPicked = [];
      if (menu && menu.entry) {
        menuPicked = selectionEntries();
        if (!menuPicked.some(function (item) { return item.path === menu.entry.path; })) menuPicked = [menu.entry];
      }
      var menuStrip = null;
      if (menu && menu.entry) {
        var stripButtons = [
          { id: "copy", icon: "copy", title: t("复制") },
          { id: "paste", icon: "paste", title: t("粘贴"), disabled: !clipboard },
          { id: "cut", icon: "scissors", title: t("剪切") },
          { id: "rename", icon: "pencil", title: menuPicked.length > 1 ? t("重命名（仅单个）") : t("重命名"), disabled: menuPicked.length !== 1 },
        ];
        if (!inTrash) stripButtons.push({ id: "trash", icon: "trash", title: t("移到废纸篓"), danger: true });
        menuStrip = h("div", { className: "dfx-menu-strip", role: "toolbar" }, stripButtons.map(function (item) {
          return h("button", {
            key: item.id,
            type: "button",
            className: "dfx-menu-quick" + (item.danger ? " dfx-menu-quick--danger" : ""),
            title: item.title,
            "aria-label": item.title,
            disabled: !!item.disabled,
            onClick: function () { menuAction(item.id); },
          }, glyph(item.icon, 20));
        }));
      }

      var menuCount = menu && menu.entry && menuPicked.length > 1
        ? h("div", { className: "dfx-menu-count" }, tf("已选 {n} 项", { n: menuPicked.length }))
        : null;

      var searchPanelNode = null;
      if (searchPanelOpen && searchPanelAnchor) {
        searchPanelNode = h(Fragment, null,
          h("div", {
            key: "sp-backdrop",
            className: "dfx-searchpanel-backdrop",
            onMouseDown: function () { setSearchPanelOpen(false); },
          }),
          h(SearchFilterPanel, {
            key: "sp-panel",
            style: {
              left: searchPanelAnchor.left + "px",
              top: searchPanelAnchor.top + "px",
              maxHeight: searchPanelAnchor.maxHeight + "px",
            },
            query: query,
            deep: searchDeep,
            mode: searchMode,
            type: searchType,
            minBytes: searchMin,
            maxBytes: searchMax,
            unit: searchUnit,
            onApply: applySearchFilters,
            onClose: function () { setSearchPanelOpen(false); },
          }));
      }

      function openSubmenuFor(item, node) {
        if (!item || !item.submenu || !node) return;
        var rect = node.getBoundingClientRect();
        setSubmenu({ id: item.id, x: rect.right + 4, y: rect.top, items: item.submenu });
      }

      var menuNode = null;
      if (menu) {
        var estimated = 16 + (menuStrip ? 46 : 0) + (menuCount ? 22 : 0);
        menuItems.filter(Boolean).forEach(function (item) { estimated += item.separator ? 11 : 40; });
        var viewportWidth = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var viewportHeight = (typeof window !== "undefined" && window.innerHeight) || 800;
        var left = menuBox ? menuBox.left : Math.max(8, Math.min(menu.x, viewportWidth - 338));
        var top = menuBox ? menuBox.top : Math.max(8, Math.min(menu.y, viewportHeight - estimated - 8));
        menuNode = h("div", {
          ref: menuRef,
          className: "dfx-menu dfx-rowmenu",
          role: "menu",
          style: {
            left: left + "px",
            top: top + "px",
            maxHeight: menuBox ? menuBox.maxHeight + "px" : undefined,
          },
          onMouseDown: function (event) { event.stopPropagation(); },
          onContextMenu: function (event) { event.preventDefault(); },
        }, (menuStrip ? [menuStrip] : []).concat(menuCount ? [menuCount] : []).concat(menuItems.filter(Boolean).map(function (item, index) {
          if (item.separator) return h("div", { key: "sep-" + index, className: "dfx-menu-sep" });
          return h("button", {
            key: item.id,
            type: "button",
            role: "menuitem",
            className: "dfx-menu-item" + (item.danger ? " dfx-menu-item--danger" : ""),
            disabled: !!item.disabled,
            onMouseEnter: function (event) {
              if (item.submenu) openSubmenuFor(item, event.currentTarget);
              else if (submenu) setSubmenu(null);
            },
            onClick: function (event) {
              if (item.submenu) {
                openSubmenuFor(item, event.currentTarget);
                return;
              }
              menuAction(item.id);
            },
          },
            h("span", { className: "dfx-menu-icon" }, glyph(item.icon, 18)),
            h("span", { className: "dfx-menu-label" }, item.label),
            item.submenu
              ? h("span", { className: "dfx-menu-chev" }, glyph("chevron", 12))
              : item.hint ? h("span", { className: "dfx-menu-hint" }, item.hint) : null);
        })));
      }

      var submenuNode = null;
      if (menu && submenu) {
        var subWidth = 228;
        var subHeight = 12;
        submenu.items.forEach(function (item) { subHeight += item.separator ? 9 : 36; });
        var svw = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var svh = (typeof window !== "undefined" && window.innerHeight) || 800;
        var subLeft = submenu.x;
        if (subLeft + subWidth > svw - 8) subLeft = submenu.x - subWidth - 8;
        subLeft = Math.max(8, Math.min(subLeft, svw - subWidth - 8));
        var subTop = Math.max(8, Math.min(submenu.y, svh - subHeight - 8));
        submenuNode = h("div", {
          className: "dfx-menu dfx-submenu",
          role: "menu",
          style: { left: subLeft + "px", top: subTop + "px" },
          onMouseDown: function (event) { event.stopPropagation(); },
          onContextMenu: function (event) { event.preventDefault(); },
        }, submenu.items.map(function (item, index) {
          if (item.separator) return h("div", { key: "ssep-" + index, className: "dfx-menu-sep" });
          return h("button", {
            key: item.id,
            type: "button",
            role: "menuitem",
            className: "dfx-menu-item" + (item.danger ? " dfx-menu-item--danger" : ""),
            disabled: !!item.disabled,
            onClick: function () { menuAction(item.id); },
          },
            h("span", { className: "dfx-menu-icon" }, glyph(item.icon, 17)),
            h("span", { className: "dfx-menu-label" }, item.label),
            item.hint ? h("span", { className: "dfx-menu-hint" }, item.hint) : null);
        }));
      }

      var popupNode = null;
      if (popup && popupItems.length > 0) {
        var popupHeight = 12;
        popupItems.forEach(function (item) { popupHeight += item.separator ? 9 : 30; });
        var popupWidth = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var popupViewHeight = (typeof window !== "undefined" && window.innerHeight) || 800;
        var popupLeft = Math.max(8, Math.min(popup.x, popupWidth - 230));
        var popupTop = Math.max(8, Math.min(popup.y, popupViewHeight - popupHeight - 8));
        popupNode = h("div", {
          ref: popupRef,
          className: "dfx-menu dfx-popup",
          role: "menu",
          style: popupBox
            ? { left: popupBox.left + "px", top: popupBox.top + "px", maxHeight: popupBox.maxHeight + "px" }
            : { left: popupLeft + "px", top: popupTop + "px", visibility: "hidden" },
          onMouseDown: function (event) { event.stopPropagation(); },
          onContextMenu: function (event) { event.preventDefault(); },
        }, popupItems.map(function (item, index) {
          if (item.separator) return h("div", { key: "psep-" + index, className: "dfx-menu-sep" });
          return h("button", {
            key: item.id,
            type: "button",
            role: "menuitem",
            className: "dfx-menu-item",
            disabled: !!item.disabled,
            onClick: function () { popupAction(item.id); },
          },
            h("span", { className: "dfx-menu-icon" }, item.checked ? glyph("check", 13) : item.icon ? glyph(item.icon, 14) : null),
            h("span", { className: "dfx-menu-label" }, item.label),
            item.hint ? h("span", { className: "dfx-menu-hint" }, item.hint) : null);
        }));
      }

      useLayoutEffect(function () {
        if (!popup || !popupRef.current) { setPopupBox(null); return; }
        var rect = popupRef.current.getBoundingClientRect();
        var vw = (typeof window !== "undefined" && window.innerWidth) || 1280;
        var vh = (typeof window !== "undefined" && window.innerHeight) || 800;
        var margin = 8;
        var left = Math.max(margin, Math.min(popup.x, vw - rect.width - margin));
        var top = Math.max(margin, Math.min(popup.y, vh - rect.height - margin));
        var maxHeight = rect.height > vh - margin * 2 ? vh - margin * 2 : vh - top - margin;
        setPopupBox({ left: left, top: top, maxHeight: Math.max(120, Math.floor(maxHeight)) });
      }, [popup, popupItems.length]);

      var dialogNode = null;
      if (dialog) {
        var close = function () { setDialog(null); };
        if (dialog.kind === "about") {
          dialogNode = h(AboutDialog, { meta: about, onClose: close });
        } else if (dialog.kind === "gitChanges") {
          dialogNode = h(GitChangesDialog, {
            repo: gitInfo && gitInfo.repo,
            branch: gitInfo && gitInfo.branch,
            groups: changeGroups,
            onClose: close,
            onOpen: function (path) { setDialog(null); load(parentOf(path), path, "in"); },
          });
        } else if (dialog.kind === "options") {
          dialogNode = h(OptionsDialog, {
            showHidden: showHidden,
            view: view,
            groupStyle: groupStyle,
            onGroupStyle: setGroupStyle,
            paneVisible: paneVisible,
            paneMode: paneMode,
            anim: anim,
            initialTab: dialog.tab,
            focusAccess: dialog.focusAccess === true,
            prefs: prefs,
            meta: about,
            sideWidth: sideConf.width,
            sideOpen: sideConf.open,
            onSideOpen: function (open) { saveSideConf({ open: !!open, width: sideConf.width }); },
            places: sideShortcuts.map(function (item) {
              return { id: item.id, label: currentLang === "en" ? item.labelEn : item.label };
            }),
            version: about && about.version ? about.version : "",
            onPrefs: function (patch) { setPrefsState(writePrefs(patch)); },
            onSideWidth: function (width) {
              var clamped = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.round(width)));
              setSideConf(function (current) { return { open: current.open, width: clamped }; });
              storeJson(SIDEBAR_KEY, { open: true, width: clamped });
            },
            onResetAll: function () {
              if (!window.confirm(t("恢复默认会清空所有偏好，确定继续？"))) return;
              [HIDDEN_KEY, PANE_KEY, VIEW_KEY, GROUP_KEY, ANIM_KEY, LANG_KEY, PREFS_KEY, SIDEBAR_KEY].forEach(function (key) {
                try { window.localStorage.removeItem(key); } catch (error) { /* storage may be unavailable */ }
              });
              setShowHidden(false);
              setPaneBoth(false, "preview");
              setPrefsState(readPrefs());
              changeView("list");
              setGroupStyleState(readStoredGroupStyle());
              setAnimState(ANIM_DEFAULT);
            },
            langPref: langPref,
            onHidden: function (next) { setShowHidden(next); },
            onLang: function (next) {
              setLangPref(next);
              langRef.current = next;
              currentLang = resolveLang(next);
              storedLang = next;
              storeLang(next);
            },
            onView: function (next) { changeView(next); },
            onPane: function (next) {
              if (next === "hidden") { setPaneBoth(false, paneMode); return; }
              setPaneBoth(true, next);
              if (!selected) return;
              if (next === "preview" && !selected.dir) openPreview(selected);
              if (next === "info") openDetails(selected);
            },
            onAnim: function (next) { setAnim(next); },
            onClose: close,
          });
        } else if (dialog.kind === "transfer") {
          dialogNode = h(TransferDialog, {
            mode: dialog.mode,
            count: dialog.count,
            places: dialog.places,
            root: dialog.root,
            onCancel: close,
            onConfirm: function (target) { var run = dialog.onConfirm; setDialog(null); run(target); },
          });
        } else if (dialog.kind === "confirm") {
          dialogNode = h(ConfirmDialog, {
            title: dialog.title,
            message: dialog.message,
            confirmLabel: dialog.confirmLabel,
            danger: !!dialog.danger,
            busy: busy,
            onCancel: close,
            onConfirm: function () { var run = dialog.onConfirm; setDialog(null); run(); },
          });
        } else {
          dialogNode = h(PromptDialog, {
            title: dialog.title,
            label: dialog.label,
            value: dialog.value,
            confirmLabel: dialog.confirmLabel,
            busy: busy,
            onCancel: close,
            onSubmit: function (value) { var run = dialog.onSubmit; setDialog(null); run(value); },
          });
        }
      }

      var quickLookNode = quickLook
        ? h("div", {
          className: "dfx-quick-backdrop",
          role: "presentation",
          onClick: function (event) { if (event.target === event.currentTarget) setQuickLook(null); },
        },
          h("div", {
            className: "dfx-quick",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": quickLook.name,
            ref: quickRef,
            tabIndex: -1,
            onKeyDown: function (event) {
              if (event.key !== "Escape" && event.code !== "Escape" && event.key !== " " && event.code !== "Space") return;
              event.preventDefault();
              event.stopPropagation();
              setQuickLook(null);
            },
          },
            h("div", { className: "dfx-quick-head" },
              h("span", { className: "dfx-name-icon" }, glyph(entryShape(quickLook), 16)),
              h("span", { className: "dfx-quick-title" }, quickLook.name),
              h("span", { className: "dfx-quick-size" }, formatSize(quickLook.size || 0)),
              h("button", {
                type: "button",
                className: "dfx-tool",
                title: t("关闭"),
                "aria-label": t("关闭"),
                onClick: function () { setQuickLook(null); },
              }, glyph("close", 14))),
            h("div", { className: "dfx-quick-body" }, quickLookBody())))
        : null;

      var dropStrip = dragEntries && dragEntries.length > 0
        ? h("div", {
          className: "dfx-dropzone" + (dropHot ? " dfx-dropzone--hot" : ""),
          role: "presentation",
          onDragOver: function (event) {
            if (!event || !event.dataTransfer) return;
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = "copy";
            setDropHot(true);
          },
          onDragLeave: function (event) {
            if (event && event.stopPropagation) event.stopPropagation();
            setDropHot(false);
          },
          onDrop: function (event) {
            if (!event) return;
            event.preventDefault();
            event.stopPropagation();
            var list = dragEntries;
            endDrag();
            sendToSession(list);
          },
        },
          h("span", { className: "dfx-dropzone-icon" }, glyph("clip", 16)),
          h("span", { className: "dfx-dropzone-text" }, tf("松手加入当前会话（{n} 项）", { n: String(dragEntries.length) })),
          h("span", { className: "dfx-dropzone-hint" }, t("文件作为附件，文件夹作为引用")))
        : null;


      return h("div", {
        "data-dfx-theme": activeThemeStyle,
        "data-dfx-layout": activeThemeDef.layout,
        "data-dfx-material": activeThemeDef.material,
        className: "dfx-root dfx-density-" + (prefs.density || "standard")
          + " dfx-form-" + String(deviceProfile.formFactor || "desktop").replace(/[^a-z]/g, "")
          + (glassOn(prefs) ? " dfx-glass-strong dfx-wall-" + (prefs.glassWall || "warm") : "")
          + (windowGlassOn ? " dfx-window-glass" : "")
          + " dfx-iconsize-" + (prefs.iconSize || "standard")
          + (panelIn && anim.enabled ? " dfx-panel-in dfx-panel-in--" + anim.effect : "")
          + (prefs.theme === "dark" ? " dfx-theme-dark" : prefs.theme === "light" ? " dfx-theme-light" : "")
          + (quickLook ? " dfx-quick-open" : ""),
        style: Object.assign(
          prefs.accent ? { "--dfx-brand": prefs.accent } : {},
          {
            "--dfx-wall-alpha": (prefs.glassImageId ? 0 : glassWallAlpha).toFixed(2),
            "--dfx-glass-image-alpha": glassImageAlpha.toFixed(2),
            "--dfx-glass-pane": Math.round(glassPane) + "%",
            "--dfx-glass-tint": Math.round(glassTint) + "%",
            "--dfx-glass-menu": Math.round(glassMenu) + "%",
            "--dfx-glass-foot": glassFoot + "%",
            "--dfx-glass-image": prefs.glassImageId && glassImageUrl ? 'url("' + glassImageUrl + '")' : "none",
            "--dfx-glass-image-size": glassImageFit.size,
            "--dfx-glass-image-position": glassImageFit.position,
            "--dfx-glass-image-repeat": glassImageFit.repeat,
          }
        ),
        ref: rootRef,
        onDragEnd: endDrag,
        onDragOver: function (event) {
          if (dragEntries || !event || !event.dataTransfer || !event.dataTransfer.types) return;
          var types = event.dataTransfer.types;
          var files = Array.prototype.indexOf.call(types, "Files") !== -1;
          if (!files) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        },
        onDrop: function (event) {
          if (dragEntries || !event || !event.dataTransfer) return;
          var dropped = event.dataTransfer.files;
          if (!dropped || dropped.length === 0) return;
          event.preventDefault();
          uploadFiles(dropped);
        },
      },
        h("div", { className: "dfx-headcard" },
          h("div", { className: "dfx-bar" },
          h("div", { className: "dfx-bar-actions" },
            h("button", {
              type: "button", className: "dfx-navbtn dfx-tip", title: t("上一级 (Backspace)"), "data-tip": t("上一级"),
              disabled: !listing || !listing.parent,
              onClick: function () { if (listing && listing.parent) load(listing.parent, undefined, "out"); },
            }, glyph("up", 16)),
            h("button", {
              type: "button", className: "dfx-navbtn dfx-tip", title: t("主目录"), "data-tip": t("主目录"),
              onClick: function () { load(null, undefined, "out"); },
            }, glyph("home", 16)),
            h("button", {
              type: "button", className: "dfx-navbtn dfx-tip", title: t("刷新"), "data-tip": t("刷新"),
              onClick: function () { load(listing ? listing.path : null, undefined, "neutral"); },
            }, h("span", { className: status === "loading" ? "dfx-spin" : undefined }, glyph("refresh", 16)))),
          h("div", {
            className: "dfx-crumbs" + (addressDraft === null ? "" : " dfx-crumbs--edit"),
            title: addressDraft === null ? (listing ? listing.path + t("（双击输入路径）") : "") : "",
            onDoubleClick: function () { startAddressEdit(); },
          }, addressDraft === null
            ? crumbs.map(function (crumb, index) {
                var last = index === crumbs.length - 1;
                return h(Fragment, { key: crumb.path },
                  index > 0 ? h("span", { className: "dfx-sep" }, glyph("chevron", 11)) : null,
                  h("button", {
                    type: "button",
                    className: "dfx-crumb" + (last ? " dfx-crumb--last" : ""),
                    title: crumb.path,
                    onClick: function () { if (!last) load(crumb.path, undefined, listing && crumb.path.length < listing.path.length ? "out" : "in"); },
                  }, crumb.label));
              })
            : h("input", {
                ref: addressRef,
                className: "dfx-address",
                value: addressDraft,
                spellCheck: false,
                autoComplete: "off",
                "aria-label": t("路径"),
                onChange: function (event) { setAddressDraft(event.target.value); },
                onKeyDown: function (event) {
                  event.stopPropagation();
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitAddress(addressDraft);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setAddressDraft(null);
                  }
                },
                onBlur: function () { setAddressDraft(null); },
              })),
          h("div", { className: "dfx-search" },
            glyph("search", 13),
            h("input", {
              ref: searchRef,
              type: "search",
              value: query,
              placeholder: searchMode === "content" ? t("搜索文件内容") : searchDeep ? t("搜索子文件夹") : t("筛选当前目录"),
              onChange: function (event) { setQuery(event.target.value); },
            }),
            h("button", {
              ref: searchFilterBtnRef,
              type: "button",
              className: "dfx-search-mode dfx-search-filter dfx-tip dfx-tip--right" + (searchFiltersActive ? " is-on" : ""),
              title: t("搜索设置"),
              "aria-label": t("搜索设置"),
              "data-tip": t("搜索设置"),
              "aria-haspopup": "dialog",
              "aria-expanded": searchPanelOpen ? "true" : "false",
              onClick: openSearchFilters,
            },
              glyph("sliders", 17)))),
        h("div", { className: "dfx-toolbar", role: "toolbar", "aria-label": t("文件操作") },
          workspacesRef.current
            ? h("button", {
              type: "button",
              className: "dfx-tool dfx-tool--ws" + (popup && popup.kind === "workspace" ? " dfx-tool--open" : ""),
              title: currentWorkspace() ? tf("工作区：{name}", { name: (currentWorkspace() || {}).title || "" }) : t("工作区"),
              "aria-label": t("切换工作区"),
              "data-tip": t("切换工作区"),
              onClick: function (event) { event.stopPropagation(); openWorkspacePopup(event); },
            },
              glyph("briefcase", 14),
              h("span", { className: "dfx-tool-label dfx-ws-label" }, (currentWorkspace() && ((currentWorkspace() || {}).title || (currentWorkspace() || {}).path)) || t("工作区")),
              glyph("chevronDown", 12))
            : null,
          h("button", {
            type: "button",
            className: "dfx-tool" + (popup && popup.kind === "new" ? " dfx-tool--open" : ""),
            title: t("新建文件夹或文件"),
            disabled: !listing,
            onClick: function (event) { openPopup("new", event); },
          }, glyph("plus", 14), h("span", { className: "dfx-tool-label" }, t("新建")), glyph("chevronDown", 12)),
          h("input", {
            ref: uploadInputRef,
            type: "file",
            multiple: true,
            hidden: true,
            onChange: function (event) {
              // clearing the input empties its FileList, so snapshot it first
              var files = Array.prototype.slice.call(event.target.files || []);
              event.target.value = "";
              uploadFiles(files);
            },
          }),
          h("input", {
            ref: folderInputRef,
            type: "file",
            multiple: true,
            hidden: true,
            webkitdirectory: "",
            directory: "",
            onChange: function (event) {
              var files = Array.prototype.slice.call(event.target.files || []);
              event.target.value = "";
              uploadFiles(files);
            },
          }),
          h("span", { className: "dfx-toolbar-sep" }),
          [
            ["cut", t("剪切"), "scissors", !hasSelection, null],
            ["copy", t("复制"), "copy", !hasSelection, null],
            ["paste", t("粘贴"), "paste", !clipboard, null],
            null,
            ["rename", t("重命名"), "pencil", selectionCount !== 1, null],
            ["trash", t("移到废纸篓"), "trash", !hasSelection, null],
            null,
          ].map(function (item, index) {
            if (!item) return h("span", { key: "sep-" + index, className: "dfx-toolbar-sep" });
            return h("button", {
              key: item[0],
              type: "button",
              className: "dfx-tool",
              disabled: item[3],
              title: item[1],
              onClick: function () { toolAction(item[0]); },
            }, glyph(item[2], 14), h("span", { className: "dfx-tool-label" }, item[1]));
          }),
          h("button", {
            type: "button",
            className: "dfx-tool" + (showHidden ? " dfx-tool--open" : ""),
            title: showHidden ? t("隐藏以点开头的条目") : t("显示以点开头的条目"),
            "aria-pressed": showHidden ? "true" : "false",
            onClick: function () { setShowHidden(!showHidden); },
          }, glyph(showHidden ? "eye" : "hidden", 14), h("span", { className: "dfx-tool-label" }, t("隐藏文件"))),
          h("span", { className: "dfx-toolbar-sep" }),
          h("button", {
            type: "button",
            className: "dfx-tool" + (popup && popup.kind === "sort" ? " dfx-tool--open" : ""),
            title: t("排序方式"),
            onClick: function (event) { openPopup("sort", event); },
          }, glyph("sortIcon", 14), h("span", { className: "dfx-tool-label" }, t("排序")), glyph("chevronDown", 12)),
          remoteMode ? null : h("span", { className: "dfx-toolbar-sep" }),
          remoteMode ? null : h("button", {
            type: "button",
            className: "dfx-tool" + (termOpen ? " dfx-tool--open" : ""),
            title: t("在终端中打开当前目录"),
            "aria-pressed": termOpen ? "true" : "false",
            onClick: function () {
              if (termOpen) { hideTerminal(); return; }
              openTerminalAt();
            },
          }, glyph("terminal", 14), h("span", { className: "dfx-tool-label" }, t("终端"))),
          remoteMode ? null : h("span", { className: "dfx-toolbar-sep" }),
          h("button", {
            type: "button",
            className: "dfx-tool" + (popup && popup.kind === "more" ? " dfx-tool--open" : ""),
            title: t("更多操作"),
            onClick: function (event) { openPopup("more", event); },
          }, glyph("moreIcon", 14), h("span", { className: "dfx-tool-label" }, t("更多")), glyph("chevronDown", 12)),
          h("div", { className: "dfx-viewswitch", role: "group", "aria-label": t("显示视图") },
            VIEW_OPTIONS.map(function (option) {
              var active = view === option.id;
              return h("button", {
                key: option.id,
                type: "button",
                className: "dfx-navbtn dfx-tip" + (active ? " dfx-navbtn--active" : ""),
                title: t(option.label) + "（" + accel(String(VIEW_MODES.indexOf(option.id) + 1)) + "）",
                "data-tip": t(option.label) + "（" + accel(String(VIEW_MODES.indexOf(option.id) + 1)) + "）",
                "aria-label": t(option.label) + t("视图"),
                "aria-pressed": active ? "true" : "false",
                onClick: function () { changeView(option.id); },
              }, glyph(option.icon, 16));
            }),
            h("button", {
              type: "button",
              className: "dfx-navbtn dfx-panebtn dfx-tip dfx-tip--right" + (paneVisible ? " dfx-navbtn--active" : ""),
              title: paneVisible ? t("隐藏右侧预览") : t("显示右侧预览"),
              "data-tip": paneVisible ? t("隐藏右侧预览") : t("显示右侧预览"),
              "aria-label": t("预览面板"),
              "aria-pressed": paneVisible ? "true" : "false",
              onClick: function () { setPaneVisible(!paneVisible); },
            }, glyph("pane", 16))))),
        h("div", { className: "dfx-body" },
          sideConf.open ? renderSidebar() : null,
          h("div", { className: "dfx-listpane" + (resizing ? " dfx-listpane--resizing" : "") + (paneVisible ? " dfx-listpane--with-preview" : ""), style: columnStyle },
            searchSummary(),
            view === "icons" || view === "grouped" ? null : h("div", {
              key: "head-" + navMotion.seq,
              className: "dfx-head dfx-head--file-first" + motionClass("dfx-head"),
            },
              headCell("name", t("名称")),
              headCell("size", t("大小")),
              headCell("mtime", t("修改时间")),
              headCell("birthtime", t("创建时间"))),

            upload
              ? h("div", { className: "dfx-upload" },
                glyph("upload", 12),
                h("span", null, upload.name),
                h("div", { className: "dfx-upload-bar" },
                  h("div", {
                    className: "dfx-upload-fill",
                    style: { width: (upload.total > 0 ? Math.round((upload.loaded / upload.total) * 100) : 0) + "%" },
                  })),
                h("span", null, upload.total > 0 ? Math.round((upload.loaded / upload.total) * 100) + "%" : ""))
              : null,
            h("div", {
              key: "rows-" + navMotion.seq,
              className: "dfx-rows"
                + (view === "icons" && entries.length > 0 && status !== "error" ? " dfx-rows--grid" : "")
                + (view === "grouped" ? " dfx-rows--grouped" : "")
                + (view === "icons" && (entries.length === 0 || status === "error") ? " dfx-rows--flat" : "")
                + motionClass("dfx-rows"),
              ref: rowsRef,
              tabIndex: 0,
              onKeyDown: onKeyDown,
              onContextMenu: openAreaMenu,
              onScroll: function (event) {
                if (menu) setMenu(null);
                var node = event && event.currentTarget;
                if (!node || scrollRaf.current) return;
                scrollRaf.current = window.requestAnimationFrame(function () {
                  scrollRaf.current = 0;
                  setScrollTop(node.scrollTop);
                });
              },
              onDragOver: function (event) {
                if (!dragEntries || dragEntries.length === 0 || !event || !event.dataTransfer) return;
                var row = event.target && event.target.closest ? event.target.closest("[data-entry-path]") : null;
                var target = row && row.getAttribute("data-entry-dir") === "1" ? row.getAttribute("data-entry-path") : (listing ? listing.path : null);
                if (!target) return;
                var blocked = dragEntries.some(function (item) { return item.path === target || target.indexOf(item.path + "/") === 0; });
                if (blocked) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDropTarget(target);
              },
              onDragLeave: function (event) {
                if (event && event.target === event.currentTarget) setDropTarget(null);
              },
              onDrop: function (event) {
                if (!dragEntries || dragEntries.length === 0 || !event) return;
                var row = event.target && event.target.closest ? event.target.closest("[data-entry-path]") : null;
                var target = row && row.getAttribute("data-entry-dir") === "1" ? row.getAttribute("data-entry-path") : (listing ? listing.path : null);
                if (!target) return;
                event.preventDefault();
                event.stopPropagation();
                var rows = dragEntries;
                setDropTarget(null);
                endDrag();
                moveInto(target, rows);
              },
            }, body)),
          previewPane),
        dropStrip,
        quickLookNode,
        termOpen ? h(TerminalDock, {
          key: "term",
          cwd: termCwd || (listing ? listing.path : ""),
          height: termHeight,
          onClose: hideTerminal,
          onGrip: startTermDrag,
          full: termFull,
          glass: glassOn(prefs),
          theme: prefs.theme,
          onToggleFull: function () { setTermFull(function (value) { return !value; }); },
          onOpenSettings: function () { setDialog({ kind: "options", tab: "term" }); },
        }) : null,
        h("div", { className: "dfx-foot" },
                    h("span", { className: "dfx-foot-env" + (remoteMode ? " is-remote" : ""), role: "group", "aria-label": t("运行环境") },
            h("span", {
              className: "dfx-foot-envchip " + (remoteMode ? "is-remote" : "is-local"),
              title: remoteMode
                ? t("远程模式：通过远程连接访问，本机应用、终端和访达操作已隐藏")
                : t("本地模式：浏览器与 DSH 主机在同一台机器上，可使用本机应用、终端和访达操作"),
            },
              h("span", { className: "dfx-foot-envdot" }),
              t(remoteMode ? "远程模式" : "本地模式")),
            h("span", {
              className: "dfx-foot-envchip is-surface",
              title: CLIENT_SURFACE === "desktop"
                ? t("桌面端：运行在 DeepSeek Harness 桌面应用中")
                : t("Web 端：运行在浏览器中"),
            },
              glyph(deviceProfile.surface === "desktop" ? "desktop" : "globe", 11),
              t(deviceProfile.surface === "desktop" ? "桌面端" : "Web 端")),
             about && about.dshVersion ? h("span", {
               className: "dfx-foot-envchip is-dsh",
               title: t("当前 DeepSeek Harness 版本"),
             }, glyph("tag", 11), "DSH v" + about.dshVersion) : null),
          h("span", { className: "dfx-foot-envsep", "aria-hidden": "true" }),
          h("span", { className: "dfx-foot-key", title: t("当前目录的构成") },
            glyph("folder", 12),
            h("span", null, tf("{n} 项 · {d} 文件夹 / {f} 文件", {
              n: String(rows.length),
              d: String(footerStats.dirs),
              f: String(footerStats.files),
            }))),
          h("span", { className: "dfx-foot-dot" }),
          h("span", { className: "dfx-foot-meta", title: t("当前目录下文件合计大小（不含子目录）") }, formatSize(footerStats.bytes)),
          listing && listing.truncated ? h(Fragment, null,
            h("span", { className: "dfx-foot-dot" }),
            h("span", null, t("已截断，仅列出前 2000 项"))) : null,
          selectionCount > 0 ? h(Fragment, null,
            h("span", { className: "dfx-foot-dot" }),
            h("span", { className: "dfx-foot-selected" },
              tf("已选 {n} 项", { n: selectionCount }),
              selectionBytes > 0 ? " · " + formatSize(selectionBytes) : "")) : null,
          clipboard ? h(Fragment, null,
            h("span", { className: "dfx-foot-dot" }),
            h("button", {
              type: "button",
              className: "dfx-foot-pill",
              title: clipboard.from
                ? tf("{label} · 来自 {path} · 点击清空", { label: t(clipboard.mode === "cut" ? "剪切" : "拷贝"), path: relativeTo(clipboard.from, listing ? listing.root : null) })
                : t("点击清空剪贴板"),
              onClick: function () { setClipboard(null); remembered.clipboard = null; },
            },
              glyph("clipboard", 12),
              h("span", null, tf(clipboard.mode === "cut" ? "已剪切 {n} 项" : "已拷贝 {n} 项", { n: clipboard.paths.length })),
              clipboard.from ? h("span", { className: "dfx-foot-pill-sub" }, relativeTo(clipboard.from, listing ? listing.root : null)) : null)) : null,
          searchNote ? h(Fragment, null,
            h("span", { className: "dfx-foot-dot" }),
            h("span", { className: "dfx-foot-key" },
              glyph("search", 12),
              h("span", null, searchNote))) : null,
          h("span", { style: { flex: "1 1 auto" } }),
          busy ? h("span", null, t("处理中…")) : null,
          notice ? h("span", { className: notice.tone === "error" ? "dfx-foot-error" : undefined }, notice.text) : null,
          showHidden ? h(Fragment, null,
            h("span", { className: "dfx-foot-dot" }),
            h("span", null, t("显示隐藏文件"))) : null,
          prefs.gitBranch !== false && gitInfo && gitInfo.branch ? h("button", {
            type: "button",
            className: "dfx-foot-pill",
            title: (gitInfo.repo ? tf("在 {repo} 上", { repo: gitInfo.repo }) : "") + "\n"
              + t("点击查看变更 · 按住 ⌥ 点击复制分支名") + "\n"
              + t("角标：M 已修改 · A 已暂存 · R 已重命名 · U 未跟踪 · ! 冲突 · 数字 目录内改动数"),
            onClick: function (event) {
              if (event && (event.altKey || event.metaKey)) {
                copyText(gitInfo.branch, tf("已复制分支名 {name}", { name: gitInfo.branch }));
                return;
              }
              if (gitChanges > 0) { setDialog({ kind: "gitChanges" }); return; }
              copyText(gitInfo.branch, tf("已复制分支名 {name}", { name: gitInfo.branch }));
            },
          },
            glyph("branch", 12),
            h("span", null, gitInfo.branch),
            gitChanges > 0 ? h("span", { className: "dfx-foot-pill-sub" }, String(gitChanges)) : null) : null,
          gitStats.length > 0 ? h("span", { className: "dfx-foot-gitstats", title: t("角标图例：按状态统计当前仓库的改动") },
            gitStats.map(function (stat) {
              return h("span", { key: stat.letter, className: "dfx-git dfx-git--" + stat.letter, title: stat.title }, stat.label + " " + String(stat.count));
            })) : null,
          h("span", { className: "dfx-foot-meta" },
            tf("{view} · 按{sort}排序", { view: view === "icons" ? t("图标视图") : t("列表视图"), sort: sortName })),
          hintsOn ? h("span", { className: "dfx-foot-keys" },
            h("button", {
              type: "button",
              className: "dfx-foot-kb",
              title: t("聚焦搜索框"),
              onClick: function () { dismissHints(); if (searchRef.current) searchRef.current.focus(); },
            }, "⌘K"),
            h("span", { className: "dfx-foot-meta" }, t("搜索")),
            h("button", {
              type: "button",
              className: "dfx-foot-kb",
              title: t("预览选中项"),
              onClick: dismissHints,
            }, "空格"),
            h("span", { className: "dfx-foot-meta" }, t("预览"))) : null),
        searchPanelNode,
        menuNode,
        submenuNode,
        popupNode,
        dialogNode);
    }

    /**
     * Register the sidebar entry and the panel it opens.
     * @param {object} ctx - client plugin context
     */
    function apply(ctx) {
      pluginCtx = ctx;
      DEVICE_PROFILE = readDeviceProfile();
      if (storedAnim === null) storedAnim = readStoredAnim();
      if (storedLang === null) {
        storedLang = readStoredLang();
        currentLang = resolveLang(storedLang);
      }
      workspacesRef.current = (ctx && ctx.workspaces) || null;
      layoutRef.current = (ctx && ctx.layout) || null;
      themeRef.current = (ctx && ctx.theme) || optionalService("theme") || null;

      registerSharedFileActions(ctx);

      ctx.effect(function () {
        var style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = CSS;
        document.head.appendChild(style);
        return function () { style.remove(); };
      }, "dsh-file-explorer: styles");

      ctx.slots.inject("main", function () {
        return ctx.slots.register({ name: "main", key: PANEL_ID }, FileExplorerPanel);
      });

      ctx.slots.inject("sidebar.panellist", function () {
        return ctx.slots.register({
          name: "sidebar.panellist",
          id: PANEL_ID,
          order: 20,
          label: t("文件管理器"),
        }, PanelIcon);
      });

      // Select the File Explorer main panel on the next DSH launch. This has
      // to live on the plugin scope: FileExplorerPanel is not mounted while
      // another main panel is selected, so its old mount effect could never
      // perform the first selection.
      ctx.effect(function () {
        if (readPrefs().autoOpen !== true) return undefined;
        // No sessionStorage "already tried" marker: a stale marker from an
        // earlier build would permanently suppress the real startup selection.
        var layout = layoutRef.current || (ctx && ctx.layout) || null;
        if (!layout || typeof layout.selectPanel !== "function") return undefined;
        var timer = window.setTimeout(function () {
          try { layout.selectPanel(PANEL_ID); } catch (error) { /* panel registration may be racing */ }
        }, 500);
        return function () { window.clearTimeout(timer); };
      }, "dsh-file-explorer: auto open on startup");
    }

    exports.SHAPES = SHAPES;
    exports.entryShape = entryShape;
    exports.kindLabel = kindLabel;
    exports.PANEL_ID = PANEL_ID;
    /** Theme seams for pure client-side preference tests. */
    exports.__themeStyleOf = themeStyleOf;
    exports.__themeDefs = THEME_STYLE_DEFS;
    exports.__readPrefs = readPrefs;
    exports.__writePrefs = writePrefs;
    exports.__glassOn = glassOn;
    /** Test seam: hand the panel a workspace service without a live DSH context. */
    exports.__setWorkspaceService = function (service) { workspacesRef.current = service || null; };
    exports.__archiveWorkspaceSessions = archiveWorkspaceSessions;
    exports.__currentWorkspacePath = currentWorkspacePath;
    /** Test seam: hand the panel a layout service (panel switching) without DSH. */
    exports.__setLayoutService = function (service) { layoutRef.current = service || null; };
    exports.FileExplorerPanel = FileExplorerPanel;
    /** Test seam: render the settings window on its own. */
    exports.__OptionsDialog = OptionsDialog;
    /** Test seam: insert composer text without a live conversation. */
    exports.__insertComposerText = insertComposerText;
    /** Test seams for the preview renderers. */
    exports.__previewKindOf = previewKindOf;
    exports.__previewError = previewError;
    exports.__folderGalleryImages = folderGalleryImages;
    exports.__renderMarkdown = renderMarkdown;
    exports.__parseDelimited = parseDelimited;
    exports.PanelIcon = PanelIcon;
    exports.inject = ["slots", "workspaces", "layout", "theme"];
    exports.apply = apply;
    return module.exports;
  }
});
