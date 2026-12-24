# API

Two small files. Both run in a browser and in Node.js 22 or later, and neither uses the network.

## `planChain(input)` in `open-slots.mjs`

| Input | Type | Meaning |
| --- | --- | --- |
| `days` | `number[]` | Whole day offsets, strictly increasing, 2 to 5,001 of them. `days[0]` is the empty date |
| `earlier` | `number[][]` | One row for each occupied date, in order. Row `i - 1` lists the earlier slots that occupant `i` may take |
| `declined` | `number[]`, optional | Occupants who said no. They keep their date |

| Output | Type | Meaning |
| --- | --- | --- |
| `count` | `number` | How many people would come earlier |
| `daysEarlier` | `number` | Days gained by everyone together |
| `open` | `number` | The slot left empty at the end |
| `moves` | `{ from, to, daysEarlier }[]` | In order. Each move frees the slot the next one takes |

It never changes the input. If nobody can move, `count` is 0 and `moves` is empty. It throws `TypeError` for a wrong shape, a later or repeated slot, days that do not increase, or an unknown `declined` number.

## `parseCsv(text)` in `csv.mjs`

Reads a table and returns `{ input, dates, labels }`. Pass `input` to `planChain`.

```csv
date,label,earlier,declined
2027-01-07,,,
2027-01-14,A,2027-01-07,
2027-01-21,B,2027-01-14,yes
2027-01-28,C,2027-01-14;2027-01-21,
2027-02-04,D,2027-01-21;2027-01-28,
```

- The row without a label is the empty date. There is exactly one, and it is the first date.
- `earlier` lists dates from the same table, split by `;` or a space.
- `declined` is `yes`, `no` or empty. The column may be left out.
- Rows may be in any order. Two rows cannot share a date: use one table for each calendar.
- A wrong table throws `TypeError` with the line to fix.

```js
import { planChain } from './open-slots.mjs'
import { parseCsv } from './csv.mjs'

const { input, dates, labels } = parseCsv(text)
for (const m of planChain(input).moves) console.log(labels[m.from], dates[m.from], 'to', dates[m.to])
```

Use labels, never real names. The library does not need to know who anyone is.

## Types

`open-slots.d.mts` and `csv.d.mts` sit next to the code, so TypeScript finds them without setup. They export `Input`, `Move`, `Proposal` and `Table`.

## Speed

`npm run bench` plans made-up calendars with a fixed seed. On December 24, 2026, on one Apple silicon laptop with Node 24, 5,000 booked dates with 39,972 options took about 1.5 milliseconds. Your numbers will differ. [Measure it in your own browser](https://thirdturn.vercel.app/open-slots).
