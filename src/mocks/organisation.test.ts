import { users } from './organisation.ts'

it('gives every person a different id and name', () => {
  expect(new Set(users.map((user) => user.id)).size).toBe(users.length)
  expect(new Set(users.map((user) => user.name)).size).toBe(users.length)
})
