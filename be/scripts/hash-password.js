// Generates an Argon2id hash for an admin password.
// The password is typed with hidden input and is never stored or printed.
// Usage: npm run hash-password
const readline = require('node:readline');
const argon2 = require('argon2');

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl._writeToOutput = (text) => {
      // Show the prompt, hide the typed characters.
      if (text.includes(question)) rl.output.write(text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const password = await askHidden('New admin password: ');
  const repeat = await askHidden('Repeat password: ');

  if (password !== repeat) throw new Error('Passwords do not match.');
  if (password.length < 12) throw new Error('Use at least 12 characters.');

  const hash = await argon2.hash(password, { type: argon2.argon2id });
  console.log('\nArgon2id hash (store this in the database, not the password):\n');
  console.log(hash);
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
