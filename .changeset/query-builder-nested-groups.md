---
'@telamonjs/ui': minor
---

`QueryBuilder` is now public (`@telamonjs/ui`): a controlled rule editor whose value is a plain, serializable tree of groups (`combinator: 'and' | 'or'`) holding rules and subgroups, with `maxDepth` to cap nesting. New types: `QueryBuilderProps`, `QueryBuilderGroup`, `QueryBuilderRule`, `QueryBuilderValue`, `QueryBuilderOperator`. The list toolbar's advanced filter keeps its flat group and its Prisma `where`; its "Clear all" now also empties the conditions shown in the dialog.
