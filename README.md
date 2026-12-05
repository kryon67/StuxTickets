<p align="center"><img src="assets/StuxBanner.png" alt="Stux Tickets" width="600"></p>

# Stux Tickets

Ticket bot for **Stux Hub**. It is a modified version of
[Discord Tickets](https://github.com/discord-tickets/bot) by eartharoid,
released under the **GPL-3.0** license (see `LICENSE`).

## What changed from the original

- Name and branding: **Stux Tickets** (console banner, logs, `/help`).
- Default settings for new servers:
  - Primary colour `#40E0D0`, success `#34E880`, error `#FF5A6E`
  - Footer `Stux Hub`
  - Language: Spanish (`es-ES`)
- Status messages show `Stux Hub | /new`.
- Usage stats are not sent to the original project (`stats: false`).
- Docker builds this repo instead of the original image.
- Logos in `assets/` (avatar, panel banner, panel thumbnail).

Everything else works like Discord Tickets, so its documentation applies:
https://discordtickets.app

## Settings you can change (web panel, `/settings`)

- **Colours and footer**: General settings.
- **Who can see tickets**: each category's *Staff roles*.
- **Who can open tickets**: each category's *Required roles* and the *Blocklist*.
- **Where tickets are created**: each category's *Discord category*.
- **Where the "open ticket" buttons are**: the panel's *Channel*.
- **Logo on the panel**: the panel's *Large image* and *Small image*, using the
  raw links of `assets/StuxBanner.png` and `assets/StuxLogo.png` in this repo.

The bot's name and profile picture are set in the Discord Developer Portal
(use `assets/StuxAvatar.png`).

## License

GPL-3.0-or-later. Original work © eartharoid (Isaac Saunders) and the
Discord Tickets contributors. Stux branding changes by kryon67.
