# Permission matrix

| Capability | Admin | HR | Candidate |
|---|---:|---:|---:|
| View platform overview | Yes | No | No |
| Approve/reject HR account | Yes | No | No |
| Create/publish company job | Admin scoped by selected company | Own company only | No |
| Browse published jobs | Yes | Yes | Yes |
| Submit application | No | No | Own account |
| View candidate applications | Platform governance only | Own company jobs only | Own applications only |
| Change application stage | Governance only | Own company applications only | No |
| Upload resume | No | No | Own profile only |
| Download resume | Admin-authorized governance | Only candidates applying to own company | Own resume only |
| Schedule/cancel interview | Platform support | Own company applications | View own interviews |
| Submit interview feedback | Platform support | Assigned reviewer workflow (UI pending) | No |
| Issue offer | Platform support | Own company applications | No |
| Accept/decline offer | No | No | Own offer only |
| Manage onboarding | Platform support | Own company offer (UI pending) | View own checklist (UI pending) |
| View hiring analytics | Platform aggregate | Own company aggregate | Own application status only |

The UI is not an authorization boundary. Every protected operation must be checked in Express middleware and in company/candidate-scoped database queries.
