#!/usr/bin/env node
/**
 * Inspection et migration assistee des anciens comptes anonymes.
 *
 * Aucun compte ni evenement n'est supprime. Par defaut le script ne fait
 * qu'afficher les comptes anonymes. La conversion d'un compte precis exige
 * --apply et conserve le meme _id, donc tous ses evenements restent rattaches.
 *
 * Usage :
 *   npm run migrate:guests -- --list
 *   npm run migrate:guests -- --id <id> --email <email> \
 *     --firstName <prenom> --lastName <nom> --password <mot-de-passe>
 *   npm run migrate:guests -- --id <id> --email <email> \
 *     --firstName <prenom> --lastName <nom> --password <mot-de-passe> --apply
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Event } from '../src/models/Event.js';
import { registerSchema } from '../src/validators/auth.schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');
const LIST = process.argv.includes('--list');

function valueOf(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function eventCountsFor(userIds) {
  if (!userIds.length) return new Map();
  const rows = await Event.aggregate([
    { $match: { ownerId: { $in: userIds } } },
    { $group: { _id: '$ownerId', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

async function listGuests() {
  const guests = await User.find({ isGuest: true })
    .select('firstName lastName email isActive createdAt lastLoginAt')
    .sort({ createdAt: 1 })
    .lean();

  if (!guests.length) {
    console.log('Aucun ancien compte anonyme trouve.');
    return;
  }

  const counts = await eventCountsFor(guests.map((guest) => guest._id));
  console.log(`${guests.length} ancien(s) compte(s) anonyme(s) :`);
  for (const guest of guests) {
    const created = guest.createdAt ? new Date(guest.createdAt).toISOString() : '-';
    const lastLogin = guest.lastLoginAt ? new Date(guest.lastLoginAt).toISOString() : '-';
    console.log(
      [
        `  id=${guest._id}`,
        `email=${guest.email}`,
        `nom=${guest.firstName} ${guest.lastName}`.trim(),
        `actif=${guest.isActive}`,
        `evenements=${counts.get(String(guest._id)) || 0}`,
        `cree=${created}`,
        `derniere_connexion=${lastLogin}`,
      ].join(' | '),
    );
  }
  console.log(
    '\nPour migrer un compte : renseignez un email verifie et un mot de passe fort,',
  );
  console.log('puis ajoutez --apply. Les evenements ne sont ni deplaces ni supprimes.');
}

async function backupGuest(user, events) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const directory = path.join(__dirname, '..', 'backups', `guests-${stamp}`);
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, 'user.json'),
    JSON.stringify(user, null, 2),
    'utf8',
  );
  await writeFile(
    path.join(directory, 'events.json'),
    JSON.stringify(events, null, 2),
    'utf8',
  );
  return directory;
}

async function convertGuest() {
  const id = valueOf('--id');
  if (!id) {
    throw new Error('Indiquez --id <identifiant du compte anonyme>.');
  }

  const parsed = registerSchema.safeParse({
    firstName: valueOf('--firstName'),
    lastName: valueOf('--lastName'),
    email: valueOf('--email'),
    password: valueOf('--password'),
    phone: valueOf('--phone'),
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Parametres invalides :\n${details}`);
  }

  const user = await User.findById(id).select('+passwordHash');
  if (!user) throw new Error('Compte introuvable.');
  if (!user.isGuest) throw new Error('Ce compte est deja un compte reel.');

  const duplicate = await User.findOne({
    _id: { $ne: user._id },
    $or: [{ email: parsed.data.email }, { pendingEmail: parsed.data.email }],
  });
  if (duplicate) {
    throw new Error(`L'email ${parsed.data.email} est deja utilise par un autre compte.`);
  }

  const events = await Event.find({ ownerId: user._id }).lean();
  console.log(`Compte anonyme : ${user._id} (${user.email})`);
  console.log(`Evenements conserves : ${events.length}`);

  if (!APPLY) {
    console.log('\nSimulation uniquement. Relancez avec --apply pour convertir ce compte.');
    return;
  }

  const directory = await backupGuest(user.toObject(), events);
  console.log(`Sauvegarde : ${path.relative(process.cwd(), directory)}`);

  user.firstName = parsed.data.firstName;
  user.lastName = parsed.data.lastName;
  user.email = parsed.data.email;
  user.pendingEmail = undefined;
  user.passwordHash = await User.hashPassword(parsed.data.password);
  user.phone = parsed.data.phone ?? user.phone;
  user.isGuest = false;
  user.emailVerified = false;
  user.isActive = true;
  user.resetTokenHash = undefined;
  user.resetTokenExpiresAt = undefined;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  user.emailVerificationSentAt = undefined;
  await user.save();

  console.log(
    `Compte migre vers ${user.email}. Les ${events.length} evenement(s) restent rattaches.`,
  );
  console.log('Aucune donnee n a ete supprimee.');
}

async function main() {
  await connectDB();

  if (LIST || !valueOf('--id')) {
    await listGuests();
    return;
  }

  await convertGuest();
}

main()
  .catch((error) => {
    console.error(`Echec : ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB().catch(() => {});
  });
