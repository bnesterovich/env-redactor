# env-redactor

Redact secret-looking values in `.env` files and JSON dumps before you paste them into a ticket, a log, or a chat thread. Keys are matched by name, and values are matched with a small shape heuristic.

```sh
node --experimental-strip-types src/cli.ts .env --keys TOKEN,SECRET --report
```

Output goes to stdout, the `--report` summary goes to stderr. Run the tests with `node --test --experimental-strip-types tests/`.
