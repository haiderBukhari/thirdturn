# What the measurements mean

There is one opening and four people in this test. A person can use any allowed earlier date or stay where they are. No later moves, no double use of a date and no partial visits are permitted. The 10 possible earlier choices form 1,024 distinct Boolean graphs. All 24 candidate orders were run on each graph, for 24,576 graph-order cases. These are synthetic stress tests. Orders of a given graph are related observations.

## Comparison

| Policy | Total people moved | Total person-days | Fewer people than search | More person-days than search |
| --- | ---: | ---: | ---: | ---: |
| Direct, one match | 23,040 | 403,200 | 18,096 | 540 |
| Repeated first match | 38,775 | 568,155 | 9,439 | 615 |
| Count-first search | 51,120 | 606,648 | 0 | 0 |

The independent oracle enumerates distinct assignments from the original lists and each person's current date. The search follows the vacancy. Both use the same stated ranking. The repeated policy stops only when no candidate can use the opening. A lower count records one case, irrespective of how many people differ. The 38.4% is the fraction 9,439 / 24,576. It does not estimate a clinical outcome, a time saving, or the percentage increase in patients served.

## Two cases to show a reviewer

When Mina can use date 0, Bilal can use dates 0 and 1, Jo can use 2 and Noor can use 3, a queue starting with Bilal takes date 0 for Bilal. Jo and Noor follow. Mina stays put. A different ordering moves all four. The demo uses equal priority. If staff rules require the first person in line to be offered date 0, enforce that constraint and show its effect.

For a genuine disagreement in objectives, set the lists to [[0],[1],[],[0]]. An order starting with Noor can move one person by 28 days. The count-first search instead moves Mina and Bilal by seven days each. Total days fall to 14 even though two people gain. That decision is a policy choice for staff. It is not a property of good medical care.

The January 7 fixture itself has an order where greedy and search both help four people. The phone exercise demonstrates a dependency and a human choice. It does not prove that search always beats a repeated waitlist.

## Invariants

- The changed moves always form a single forward sequence of released dates. There are no strictly earlier directed cycles.
- The final opening equals the sum of gains measured in weeks because the intermediate dates cancel. A booking can move earlier by more than a week.
- The smallest shift search keeps other inputs fixed and enumerates integers in [0, 30]. It cannot promise that the provider can actually deliver the shift.
- A negative case remains valuable. A planner cannot help four people if one of those four has declined.

Run node engine/check.mjs and compare with results.json. The check includes additional examples, fixed edge cases and overlapping named cases. Do not report them as independent patient records.
