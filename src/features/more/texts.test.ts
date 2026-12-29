import { expect, it } from 'vitest'
import { settingsTexts as t } from './texts'

it.each([
  [4, 2, 'Înlocuiești cele 4 programe de pe acest dispozitiv cu cele 2 din fișier?'],
  [1, 1, 'Înlocuiești programul de pe acest dispozitiv cu cel din fișier?'],
  [21, 20, 'Înlocuiești cele 21 de programe de pe acest dispozitiv cu cele 20 din fișier?'],
  [0, 1, 'Aduci programul din fișier?'],
  [0, 20, 'Aduci cele 20 de programe din fișier?'],
  [3, 0, 'Înlocuiești datele de pe acest dispozitiv cu o copie fără programe?'],
])('asks about %i programs here and %i in the file', (here, inFile, title) => {
  expect(t.replaceTitle(here, inFile)).toBe(title)
})

it('counts what is on the device', () => {
  expect(t.onDevice(1, 20)).toBe('Pe acest dispozitiv: 1 program și 20 de piese.')
})
