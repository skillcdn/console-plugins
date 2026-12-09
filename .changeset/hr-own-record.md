---
"@skillcdn/console-plugin-hr": patch
---

HR no longer keeps their own leave. Doing any of the following to one's own record is now refused (`own_record`), and another HR or an administrator of the console does it:
- giving or taking days of one's own balance with `adjust`;
- reversing a line of it with `reverse`;
- writing one's own record with `enroll`, the hire day and the policy among it;
- writing one's own last day with `offboard`;
- cancelling one's own approved leave past its kind's rule.

HR's own approved leave is now cancelled by its kind's rule, as anyone's is, and a request's view says so.

An administrator of the console, who answers for everything and may grant HR to anyone, keeps their own as before. So in an organization whose one HR person administers the console, nothing changes.
