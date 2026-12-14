# Phase 3 local performance baseline

Measured on Windows with Node 26.15.0 and MariaDB 10.4.32 over loopback. Each HTTP measure included response JSON parsing. Each timing used one warm-up and ten sequential samples against fictional data.

| Measurement | Median | Max |
| --- | ---: | ---: |
| Student sign-in | 44.38 ms | 47.45 ms |
| Student dashboard snapshot | 9.32 ms | 11.03 ms |
| Public catalog on the small fixture | 7.05 ms | 9.60 ms |
| Indexed MySQL section lookup by ID | 0.33 ms | 0.49 ms |
| Public catalog with 500 additional offerings | 35.21 ms | 53.23 ms |

The 500-offering check asserted that all 500 fictional offerings were present in every response. Vite reported a production build of roughly 0.26 seconds with 52 transformed modules. Its JavaScript bundle was approximately 340 kB and 100 kB gzip. A timed browser render of the 500-offering catalog, sustained request volume and a long-run memory profile were outside this baseline.

The dashboard reads several tables in one repeatable-read transaction. Schema capability discovery also runs per snapshot. The client polls every five seconds when visible, refreshes on focus, and refreshes immediately after a mutation. Its request-pending flag suppresses overlapping polls and its abort controller cancels pending work on unmount. The work exercised connection release paths and shut down its test servers. These runs cover short-lived cleanup and do not establish long-run connection or memory behavior.

For Phase 4, capture query plans and row counts for the catalog and snapshot at representative sizes, profile the browser and connection pool over a longer session, then consider pagination or a schema capability cache if measurements support it.

Reproduce with `npm.cmd --prefix backend run test:performance` and `npm.cmd --prefix frontend run build`. The performance command resets the marked fixture database.
