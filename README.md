# ThirdTurn

A clinic visit is cancelled. The date could help several people, but a shuttle that arrives ten minutes late blocks it. ThirdTurn finds the smallest change that would open it, asks the right partner with permission, and moves people earlier only if each of them agrees and staff confirm.

Everything here is synthetic. It is scheduling support, not medical advice.

- **Four websites, four published agents.** Clinic, mobility, imaging and interpretation each own their record. They talk through the official browser runtime of the [agentic web project](https://github.com/cognizant-ai-labs/agentic-web).
- **Agents read and explain. Code decides. People consent.** No agent can book, approve or refuse.
- **Ask by typing or by voice.** A live call uses the same agents and the same rules. Permission is always a click, never a spoken word.
- **Permission before contact.** A no sends nothing. A request that names a patient is stopped in code.

## Run it

Needs Node 24, PostgreSQL 16 command-line tools, and Google Chrome for the browser tests.

```sh
npm install
npm run build
npm start
```

Open http://127.0.0.1:8180 for the homepage, or http://127.0.0.1:8180/app to go straight to the application.

The assistant and live calls use two server keys. Copy `.env.example` to `.env` and fill them in. Visitors never need a key, and a key never reaches the page. Without them the rest of the product works the same.

## Read more

[Status and test results](STATUS.md) · [Plan](PLAN.md) · [Put it online](docs/Deploy.md) · [Submission material](submission/)

## License

[MIT](LICENSE). Vendored and embedded work keeps its own license, listed in [THIRD-PARTY.md](THIRD-PARTY.md).
