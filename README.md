# CloudCLI Mobile Kit

Use Claude Code on a Windows laptop from your phone. Everything (files, shell, Claude) runs on the
laptop; the phone is just a browser window into it.

Built on:
- **[CloudCLI](https://github.com/siteboon/claudecodeui)**: open-source web UI for Claude Code (chat, files, shell, git)
- **[Tailscale](https://tailscale.com)**: private network so the phone can reach the laptop from anywhere

This repo adds:
- **Mobile terminal toolbar** for CloudCLI's Shell tab (replaces its built-in bar)
  - **Paste**: a text box that works with the phone's normal long-press → Paste, then **Send** / **Send + Enter**
    (CloudCLI's paste uses the Clipboard API, which browsers block on plain `http://`)
  - **Enter, Esc, ⇧Tab, ↑ ↓ ← →**
  - **Login / Logout**: type `/login` / `/logout` into Claude Code (Logout needs a second tap to confirm)
  - **⇞ ⇟ ⤓**: page up, page down, and jump to the bottom of the terminal
- **Always-on server**: a logon scheduled task that starts CloudCLI hidden and restarts it if it crashes
- **Update-proof patching**: the toolbar is re-injected every time the server starts, so `cloudcli update` doesn't remove it

## Setup

1. **Install Node.js 22+** and the **Claude Code CLI**, and sign in to Claude (`claude`, then `/login`).
2. **Install CloudCLI**. The native modules need their install scripts:
   ```powershell
   npm install -g --allow-scripts=@cloudcli-ai/cloudcli,bcrypt,better-sqlite3,node-pty @cloudcli-ai/cloudcli
   ```
3. **Install this kit**:
   ```powershell
   git clone https://github.com/joshtucker234/cloudcli-mobile-kit.git
   cd cloudcli-mobile-kit
   powershell -ExecutionPolicy Bypass -File .\install.ps1            # add -NoSleepOnAC to keep the laptop awake while plugged in
   ```
4. **Create the CloudCLI account right away** at `http://localhost:3001`. The first visitor sets the
   username and password, and the server listens on all network interfaces.
5. In CloudCLI **Settings**:
   - **Tools**: enable the tools Claude may use (all are off by default)
   - **Appearance → Project Sorting → Recent Activity**: most recently used projects at the top (saved server-side, applies to every device)
6. **Tailscale**: install it on the laptop and the phone, and sign in to the same account on both. Optionally run
   `tailscale set --unattended=true` (as admin) so it stays connected while you're signed out of Windows.
7. **On the phone**: turn Tailscale on and open `http://<laptop-tailscale-name>:3001`, or use the
   laptop's `100.x.y.z` Tailscale IP. Add it to the home screen.

### If the phone can't connect
Windows Firewall may block inbound port 3001. From an **admin** PowerShell, allow it from Tailscale only:
```powershell
New-NetFirewallRule -DisplayName "CloudCLI (Tailscale only)" -Direction Inbound -Action Allow -Protocol TCP `
  -LocalPort 3001 -RemoteAddress 100.64.0.0/10 -InterfaceAlias Tailscale -Profile Any
```

## Customizing

| File | What it is |
|---|---|
| `src/mobile-terminal-helper.js` | The toolbar. `KEYS` holds the key buttons, and `bar.append(...)` sets the layout. |
| `scripts/patch-cloudcli.ps1` | Copies the helper into CloudCLI's `dist/` and adds a `<script>` tag to `index.html`. |
| `scripts/run-cloudcli.ps1` | Restart loop: patch, then start the server; restarts 10 seconds after it exits. |
| `scripts/start-hidden.vbs` | Starts the loop with no console window (used by the scheduled task). |
| `install.ps1` / `uninstall.ps1` | Set up or remove everything above. |

After editing, run `.\install.ps1` again and reload the page on the phone. The script URL is cache-busted.
To try the toolbar on a desktop browser, open `http://localhost:3001/?termhelper=1`.

## Notes

- **Chat vs Shell:** both are Claude Code on the laptop. Chat uses the Agent SDK in a chat UI. Shell is a
  real terminal running the `claude` CLI. Slash commands like `/login` only work in Shell.
- **Login is laptop-wide.** Logging out from the phone logs out every Claude session on the laptop, and
  Chat shows "not logged in" until you log in again from Shell.
- **Laptop requirements:** it must stay on, logged in, awake, and online. Closing the lid may still put it to sleep,
  depending on power policy.
- **Logs:** `~/.cloudcli/server.log`. Restart with `Start-ScheduledTask CloudCLI`.
- **Security:** CloudCLI's Shell tab is a remote shell on your machine. Keep port 3001 reachable only over
  Tailscale or a trusted LAN, never a public tunnel.

## License

MIT for the files in this repo. CloudCLI itself is a separate project under AGPL-3.0. This kit doesn't include
any of its code; it only adds a script tag to your local install at runtime.
