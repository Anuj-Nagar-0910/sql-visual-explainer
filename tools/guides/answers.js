/* The "In short" box at the top of each guide: the answer in one or two sentences, for people in a hurry
 * and for search and AI tools that quote one passage. Keep each one true on its own, without the page around it. */
'use strict';
module.exports = {
  'what-is-sql': 'SQL is the language you use to ask questions of data stored in tables. You describe the result you want, such as "customers from Delhi", and the database works out how to find it.',
  'sql-select-where': '{{SELECT}} chooses the columns and {{WHERE}} chooses the rows. {{SELECT name FROM customers WHERE city = \'Delhi\'}} shows one column, and only the rows where the city is Delhi.',
  'sql-joins': 'A JOIN combines rows from two tables that share a value, such as a customer id. {{INNER JOIN}} keeps only the rows with a match. {{LEFT JOIN}} keeps every row from the first table and fills the gaps with NULL.',
  'sql-group-by-having': '{{GROUP BY}} puts rows with the same value together and gives one row per group, usually with a COUNT, SUM or AVG. {{WHERE}} filters rows before grouping, and {{HAVING}} filters the groups afterwards.',
  'sql-null': 'NULL means the value is not known. Comparing anything with NULL is never true, so {{= NULL}} finds nothing. Use {{IS NULL}} to find missing values and {{COALESCE}} to replace them.',
  'sql-order-of-execution': 'SQL is logically run in this order: FROM and JOIN, WHERE, GROUP BY, HAVING, window functions, SELECT, DISTINCT, ORDER BY, LIMIT. That is why, in most databases, WHERE cannot use a name you made in SELECT.',
  'sql-window-functions': 'A window function calculates across a set of related rows and writes the answer beside each one. Unlike GROUP BY, it does not reduce the number of rows. You can recognise it by the word {{OVER}}.',
  'sql-cte-with': 'A CTE is a named result that you make with {{WITH}} at the start of a query and then use like a table. It lasts only for that one query, and it lets you write a long query as a list of small steps.',
  'sql-subqueries': 'A subquery is a query in brackets inside another query. It can give one value to compare with, a list to use with {{IN}}, or a yes or no answer with {{EXISTS}}.',
  'sql-date-functions': 'To group by month in SQLite, use {{strftime(\'%Y-%m\', order_date)}}. To count the days between two dates, subtract their {{julianday()}} values. Other databases can do the same, but the function names are different.',
  'history-of-sql': 'SQL was created at IBM in the early 1970s by Donald Chamberlin and Raymond Boyce. It was based on the relational model that Edgar F. Codd published in 1970. It became an ANSI standard in 1986.',
  'sql-case-when': '{{CASE WHEN}} is the if/else of SQL. It checks conditions from top to bottom and returns the value of the first one that is true. If none is true, it returns the {{ELSE}} value, or NULL when there is no ELSE.',
  'sql-union-intersect-except': '{{UNION}} stacks two results and removes repeated rows, and {{UNION ALL}} keeps them. {{INTERSECT}} keeps the rows found in both results. {{EXCEPT}} keeps the rows of the first that are not in the second.',
  'install-sqlite': 'SQLite is free and needs no server or account. Download the command-line tools from sqlite.org, run {{sqlite3 shop.db}}, and you have a database in one ordinary file.',
  'sql-insert-update-delete': '{{INSERT}} adds rows, {{UPDATE}} changes them and {{DELETE}} removes them. Run a SELECT with the same WHERE first, because UPDATE or DELETE without a WHERE affects every row in the table.',
  'sql-create-table': '{{CREATE TABLE}} names a table, lists its columns and gives each one a type. Constraints such as {{NOT NULL}}, {{UNIQUE}} and {{CHECK}} are rules that stop wrong data from being saved.',
  'sql-primary-foreign-keys': 'A primary key is the column that identifies each row, so it is never repeated. A foreign key is a column that points to a primary key in another table, such as the customer id on an order.',
  'sql-distinct-duplicates': '{{SELECT DISTINCT}} removes repeated rows from a result, but it does not change the table. To find duplicates in the table, group by the column and keep the groups with {{HAVING COUNT(*) > 1}}.',
  'sql-string-functions': 'Use {{TRIM}} to remove extra spaces, {{UPPER}} and {{LOWER}} to change capitals, {{SUBSTR}} to cut out part of a text, {{REPLACE}} to swap characters, and {{||}} to join texts together.',
  'sql-indexes-explain': 'A query is often slow because the database reads every row, which is called a full table scan. An index is a sorted list that lets it jump to the matching rows. {{EXPLAIN QUERY PLAN}} shows which one SQLite uses.',
  'sql-analyze-csv': 'Load the CSV into a table and look at a few rows. Check for missing values, repeats and wrong types, and fix them. Then answer your questions with GROUP BY.',
  'sql-cheat-sheet': 'Most SQL queries use the same few parts, always written in this order: SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT. Each one has a short example below.',
  'sql-top-n-per-group': 'Number the rows inside each group with {{ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)}} in a CTE, then keep the rows where that number is N or less. Use {{RANK}} if you want to keep ties.',
  'which-database-should-i-learn': 'Start with SQLite if you want no setup, or PostgreSQL if you want one that many companies use. The basic SQL is almost the same in all four, so what you learn moves with you.'
};
