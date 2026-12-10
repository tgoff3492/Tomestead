// Firestore rules for households, run against the Firebase emulator (GitHub Actions: "Rules tests").
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, arrayUnion, arrayRemove, Timestamp, deleteField } from 'firebase/firestore';

let env;
const tok = (email, extra = {}) => ({ email, email_verified: true, ...extra });
const as = (uid, email) => env.authenticatedContext(uid, tok(email || `${uid}@x.test`)).firestore();
const soon = () => Timestamp.fromMillis(Date.now() + 7 * 86400000);

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'tomestead-rules', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'households', 'H1'), { name: 'Smiths', owner: 'ann', members: ['ann', 'bob'], names: { ann: 'Ann', bob: 'Bob' } });
    await setDoc(doc(db, 'households', 'H2'), { name: 'Joneses', owner: 'zed', members: ['zed'], names: { zed: 'Zed' } });
    await setDoc(doc(db, 'households', 'H1', 'shelves', 'bob'), { name: 'Bob', books: [], sig: 'x' });
    await setDoc(doc(db, 'householdInvites', 'ABCDEFGH'), { hid: 'H1', by: 'ann', name: 'Smiths', until: soon() });
    await setDoc(doc(db, 'householdInvites', 'OLDOLDAA'), { hid: 'H1', by: 'ann', name: 'Smiths', until: Timestamp.fromMillis(Date.now() - 1000) });
    await setDoc(doc(db, 'invites', 'fam@x.test'), { family: true });
  });
});

test('members read their household and its shelves; others cannot', async () => {
  await assertSucceeds(getDoc(doc(as('bob'), 'households', 'H1')));
  await assertSucceeds(getDoc(doc(as('ann'), 'households', 'H1', 'shelves', 'bob')));
  await assertFails(getDoc(doc(as('zed'), 'households', 'H1')));
  await assertFails(getDoc(doc(as('zed'), 'households', 'H1', 'shelves', 'bob')));
  await assertSucceeds(getDocs(query(collection(as('bob'), 'households'), where('members', 'array-contains', 'bob'))));
  await assertFails(getDocs(collection(as('zed'), 'households')));
});

test('creating a household: only with yourself as the one member and owner', async () => {
  await assertSucceeds(setDoc(doc(as('cat'), 'households', 'H3'), { name: 'Cats', owner: 'cat', members: ['cat'], names: { cat: 'Cat' } }));
  await assertFails(setDoc(doc(as('cat'), 'households', 'H4'), { name: 'Cats', owner: 'cat', members: ['cat', 'ann'], names: {} }));
  await assertFails(setDoc(doc(as('cat'), 'households', 'founders'), { name: 'X', owner: 'cat', members: ['cat'], names: {} }));
  await assertSucceeds(setDoc(doc(as('fam', 'fam@x.test'), 'households', 'founders'), { name: 'Our family', owner: 'fam', members: ['fam'], names: {} }));
});

test('joining needs a live invite to that household, and adds only yourself', async () => {
  await assertFails(updateDoc(doc(as('cat'), 'households', 'H1'), { members: arrayUnion('cat') }));
  await assertFails(updateDoc(doc(as('cat'), 'households', 'H1'), { members: arrayUnion('cat'), joinCode: 'OLDOLDAA' }));
  await assertFails(updateDoc(doc(as('cat'), 'households', 'H2'), { members: arrayUnion('cat'), joinCode: 'ABCDEFGH' }));
  await assertFails(updateDoc(doc(as('cat'), 'households', 'H1'), { members: arrayUnion('cat', 'dan'), joinCode: 'ABCDEFGH' }));
  await assertSucceeds(updateDoc(doc(as('cat'), 'households', 'H1'), { members: arrayUnion('cat'), 'names.cat': 'Cat', joinCode: 'ABCDEFGH' }));
});

test('members can leave and rename themselves, but not add or remove others', async () => {
  await assertFails(updateDoc(doc(as('bob'), 'households', 'H1'), { members: arrayRemove('ann') }));
  await assertFails(updateDoc(doc(as('bob'), 'households', 'H1'), { members: arrayUnion('dan') }));
  await assertFails(updateDoc(doc(as('bob'), 'households', 'H1'), { name: 'Bobs' }));
  await assertSucceeds(updateDoc(doc(as('bob'), 'households', 'H1'), { 'names.bob': 'Robert' }));
  await assertSucceeds(updateDoc(doc(as('bob'), 'households', 'H1'), { members: arrayRemove('bob'), 'names.bob': deleteField() }));
});

test('the owner renames, removes people and can be the last one out', async () => {
  await assertSucceeds(updateDoc(doc(as('ann'), 'households', 'H1'), { name: 'The Smiths' }));
  await assertSucceeds(deleteDoc(doc(as('ann'), 'households', 'H1', 'shelves', 'bob')));
  await assertSucceeds(updateDoc(doc(as('ann'), 'households', 'H1'), { members: arrayRemove('bob') }));
  await assertFails(updateDoc(doc(as('ann'), 'households', 'H1'), { members: arrayUnion('dan') }));
  await assertSucceeds(deleteDoc(doc(as('ann'), 'households', 'H1')));
  await assertFails(deleteDoc(doc(as('zed'), 'households', 'H1')));
});

test('shelves: you write only your own, in your own household', async () => {
  await assertSucceeds(setDoc(doc(as('ann'), 'households', 'H1', 'shelves', 'ann'), { name: 'Ann', books: [], sig: 'y' }));
  await assertFails(setDoc(doc(as('ann'), 'households', 'H1', 'shelves', 'bob'), { name: 'Bob', books: [], sig: 'y' }));
  await assertFails(setDoc(doc(as('zed'), 'households', 'H1', 'shelves', 'zed'), { name: 'Zed', books: [], sig: 'y' }));
});

test('invite codes: members make them for their own household; anyone signed in can look one up', async () => {
  await assertSucceeds(setDoc(doc(as('bob'), 'householdInvites', 'ZZZZ2222'), { hid: 'H1', by: 'bob', name: 'Smiths', until: soon() }));
  await assertFails(setDoc(doc(as('zed'), 'householdInvites', 'ZZZZ3333'), { hid: 'H1', by: 'zed', name: 'Smiths', until: soon() }));
  await assertFails(setDoc(doc(as('bob'), 'householdInvites', 'ABCDEFGH'), { hid: 'H1', by: 'bob', name: 'Smiths', until: soon() }));
  await assertSucceeds(getDoc(doc(as('cat'), 'householdInvites', 'ABCDEFGH')));
});
