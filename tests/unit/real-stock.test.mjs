import test from 'node:test';
import assert from 'node:assert/strict';
import { pickStock, mergeStock } from '../../src/domain/real-stock.js';

const backup = {
  items: [
    {
      uid: 'a',
      item: 'KL005',
      cost: 12.5,
      photos: ['ph:1'],
      img: 'data:image/png;base64,xx',
      by: 'Sam Sample',
      _meta: { version: 2, updatedBy: 'Sam Sample' },
    },
  ],
  suppliers: [
    {
      name: 'Profile Co',
      account: 'A1',
      email: 'orders@p.example.com',
      phone: '01632 1',
      address: '1 Road',
      contact: 'Sam',
    },
  ],
  contacts: [
    {
      id: 'K1',
      co: 'Profile Co',
      type: 'Supplier',
      name: 'Sam Sample',
      phone: '01632',
      mobile: '07700',
      email: 'x@p.example.com',
      addr: 'Rd',
    },
    { id: 'K2', co: 'Customer', type: 'Customer', name: 'Pat' },
  ],
  stockLists: { locs: ['Rack 1'] },
  leads: [{ id: 'L1' }],
  staff: [{ name: 'Sample Person' }],
  sec: { pin: 'x' },
};

test('pickStock keeps stock and costs, drops numbers, addresses, names, photos and everything else', () => {
  const R = pickStock(backup, 2);
  assert.equal(R.ver, 3);
  assert.deepEqual(R.items, [
    { uid: 'a', item: 'KL005', cost: 12.5, by: 'Office', _meta: { version: 2, updatedBy: 'Office' } },
  ]);
  assert.deepEqual(R.suppliers, [{ name: 'Profile Co', account: 'A1', email: 'orders@p.example.com' }]);
  assert.deepEqual(R.supContacts, [{ id: 'K1', co: 'Profile Co', type: 'Supplier', email: 'x@p.example.com' }]);
  assert.deepEqual(R.stockLists, { locs: ['Rack 1'] });
  for (const k of ['leads', 'staff', 'sec', 'contacts']) assert.equal(R[k], undefined);
  assert.doesNotMatch(JSON.stringify(R), /01632|07700|Road|Sam|Pat/);
});

test('mergeStock replaces the stock, keeps this device’s private supplier details and other contacts', () => {
  const R = pickStock(backup);
  const cur = {
    items: [{ item: 'SAMPLE' }],
    suppliers: [{ name: 'profile co', phone: '01632 1', address: '1 Road' }, { name: 'Example Ltd' }],
    contacts: [backup.contacts[0], backup.contacts[1], { co: 'Example Ltd', type: 'Supplier' }],
  };
  const m = mergeStock(R, cur);
  assert.deepEqual(m.items, R.items);
  assert.equal(m.suppliers.length, 1);
  assert.equal(m.suppliers[0].name, 'Profile Co');
  assert.equal(m.suppliers[0].phone, '01632 1');
  assert.equal(m.contacts.length, 2);
  assert.equal(m.contacts[0].co, 'Customer');
  assert.equal(m.contacts[1].name, 'Sam Sample');
  assert.equal(m.contacts[1].mobile, '07700');
});
