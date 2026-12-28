<img src="icon.png" width="96" alt="">

# Mucronix Shorts Redirect for YouTube

A small userscript that opens YouTube Shorts in the normal YouTube player, with the seek bar, speed, quality, subtitles and full screen.

**[Install the script](https://raw.githubusercontent.com/mucronix/shorts-redirect/main/mucronix-shorts-redirect.user.js)** (you need a userscript manager first, see below)

[Product page](https://mucronix.com/products/scripts/mucronix-shorts-redirect) · [Documentation](https://mucronix.com/docs/mucronix-shorts-redirect) · [Русский](#русский)

## Why another one

Since December 2026 YouTube sends some viewers from the normal player straight back to Shorts. Scripts that only rewrite the address then reload the page again and again. This script notices the return and opens the video through YouTube's own in-page navigation instead.

## What it does

- Opens a Short in the normal player when you click it on YouTube, without reloading the page.
- Does the same for direct links: from another site, a messenger or a new tab.
- Keeps the start time (`?t=`) of the link.
- Keeps the Back button working.
- Leaves ordinary videos and the Shorts tabs of channels alone.

There are no settings. The script collects nothing and connects to nothing except YouTube itself.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. In Chrome, Edge and other Chromium browsers, open the settings of that extension and turn on **Allow User Scripts**. If there is no such switch, turn on **Developer mode** on the extensions page.
3. Open the [script](https://raw.githubusercontent.com/mucronix/shorts-redirect/main/mucronix-shorts-redirect.user.js) and press **Install**.
4. Reload any open YouTube tabs.

Turn off other Shorts redirect scripts and extensions: two of them at once get in each other's way.

## Good to know

- If YouTube returns you to Shorts, a direct link may show the Shorts player for a moment before the normal one opens.
- A vertical video stays vertical. Full screen makes it as tall as your screen, with empty space at the sides.
- It works in the browser only, not in the YouTube app.
- The script relies on how YouTube works inside, and YouTube can change that at any time. If it stops working, please [open an issue](https://github.com/mucronix/shorts-redirect/issues).

## Русский

Скрипт открывает YouTube Shorts в обычном плеере YouTube: с перемоткой, скоростью, качеством, субтитрами и полным экраном.

С декабря 2026 года YouTube возвращает часть зрителей из обычного плеера обратно в Shorts, и простые скрипты бесконечно перезагружают страницу. Этот скрипт замечает возврат и открывает ролик через внутреннюю навигацию YouTube.

**Установка**

1. Установите [Tampermonkey](https://www.tampermonkey.net/) или [Violentmonkey](https://violentmonkey.github.io/).
2. В Chrome, Edge и других браузерах на Chromium откройте настройки этого расширения и включите «Разрешить пользовательские скрипты». Если такого переключателя нет, включите «Режим разработчика» на странице расширений.
3. Откройте [скрипт](https://raw.githubusercontent.com/mucronix/shorts-redirect/main/mucronix-shorts-redirect.user.js) и нажмите «Установить».
4. Обновите открытые вкладки YouTube.

Другие скрипты и расширения для Shorts отключите: вдвоём они мешают друг другу.

## License

[MIT](LICENSE). This project is not affiliated with YouTube or Google. YouTube is a trademark of Google LLC.
