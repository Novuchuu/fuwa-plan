# Working on Fuwa Plan

Fuwa Plan is local-first. Windows and Android. The only network is device-to-device sync. Do not add telemetry, accounts, or any other network use.

## Screens

- New screens use the theme tokens and classes that already exist (`app/src/app.css` and the shared tokens it imports). Do not invent a new palette.
- Each component has its own class names. Do not reuse a class name from another component.
- No unstyled text. Every visible string sits in an element whose class sets size, weight, and colour.
- Check the layout at 412px wide before finishing a screen.
