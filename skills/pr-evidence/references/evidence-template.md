# Evidence section template

Replace each `<...>` with real values. Remove the parts that the PR does not need.

````markdown
## Evidence

<Environment>, <device or browser>, <role> account.

| <Caption 1> | <Caption 2> | <Caption 3> |
| --- | --- | --- |
| <img src="<url-1>" width="240"> | <img src="<url-2>" width="240"> | <img src="<url-3>" width="240"> |

Changed screen:

| Before | After |
| --- | --- |
| <img src="<url-before>" width="240"> | <img src="<url-after>" width="240"> |

<Interaction name>:

<img src="<url-gif>" width="240">

API:

<paste each api-capture .md file here>

End-to-end checks on <environment>:

- `<METHOD> <path>`: <status>. <What the UI showed after the call.>
- <Error case>: <what the user saw>. <Whether the app called the API.>
- <Test data cleanup, for example "All test users were deleted.">

Checks:

- `<test command>`: <n>/<n> pass.
- <Lint and format>: clean.
- <Type check>: <result, compared with the base branch if the base has errors>.
````

## Rules for the section

- Put the captions in the table header. Keep each caption to two to four words.
- Use three mobile images or two desktop images per row.
- Write each check as a fact with a number or a status code.
- If a part of the flow was not tested, write it as "Not tested: <step>, because <reason>".
