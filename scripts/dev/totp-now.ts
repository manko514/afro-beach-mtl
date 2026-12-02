/** Development only: prints the current code for a base32 secret. */
import { totpCode } from '../../src/lib/auth/totp';
console.log(totpCode(process.argv[2]!));
