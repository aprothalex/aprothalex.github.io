# ALIOTH

**An open-source, browser-based learning laboratory for physics, mathematics and engineering.**

ALIOTH is a mobile-first educational web app designed to make technical subjects easier to explore through interactive visualisations, equation tools, simulations and study material. It is published as a GitHub Pages site and can also be installed as a Progressive Web App on supported devices.

- **Live app:** https://aprothalex.github.io/
- **Visual GATE + JEST Study Studio:** https://aprothalex.github.io/study-studio.html
- **Physics Desk:** https://aprothalex.github.io/physics-desk.html
- **Source code:** https://github.com/aprothalex/aprothalex.github.io
- **Maintainer:** [@aprothalex](https://github.com/aprothalex)

## Project goals

1. Make physics, mathematics and engineering learning resources freely accessible.
2. Connect equations to explanations, worked problems and visual models.
3. Support exam preparation, including GATE EC/ECE and JEST Physics.
4. Make the app usable on mobile devices, including low-cost Android phones.
5. Welcome contributions, corrections, translations and new educational content.

## Current features

The repository currently contains a browser app with interactive 4D visualisation, equation tools, simulations, a Python runner interface, a personal file area, a challenge section, and separate textbook/equation pages. Feature completeness and browser/device compatibility vary. Please report reproducible issues rather than assuming every listed feature is production-ready.

## Run locally

No build step is required for the current static version.

1. Clone or download this repository.
2. Serve the repository root with any static HTTP server.
3. Open the local address in a modern browser.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000. Some features require an internet connection because they load external libraries or services.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Good first contributions include fixing a reproducible bug, improving accessibility or mobile layout, correcting an equation with a source, adding a clearly explained worked problem, and improving documentation.

Please do not submit copied textbook chapters, paid course material, exam solutions or images unless you have the right to redistribute them. When adding technical content, cite a reliable source and state assumptions, units and conventions.

## Roadmap

- Improve equation rendering and verify textbook-style notation on mobile.
- Expand and cross-check GATE EC/ECE and JEST Physics topic coverage.
- Add original, step-by-step worked questions with diagrams and visual explanations.
- Improve automated checks, accessibility, offline behaviour and documentation.
- Build a transparent contribution and issue-triage process.

The roadmap is not a claim that these items are already complete. Progress should be tracked in GitHub Issues.

## License

The original project code and documentation are licensed under the MIT License. See [LICENSE](LICENSE). Third-party libraries, images, fonts and other assets remain under their respective licenses. This repository does not grant rights to materials owned by other people.

## Community

Please use GitHub Issues to report bugs or suggest improvements. Be respectful, include enough detail to reproduce a problem, and never post passwords, API keys or personal information.
