import { generateEncryptionKey } from "./encryption.ts";

process.stdout.write(`${generateEncryptionKey()}\n`);
