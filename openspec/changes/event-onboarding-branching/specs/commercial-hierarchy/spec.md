# Delta for commercial-hierarchy

## MODIFIED Requirements

### Requirement: RPC v2 create_project_draft Additive Params

The `create_project_draft` RPC MUST preserve its additive `p_form_answers` contract, atomic transaction, SECURITY INVOKER posture, and grants. It MUST receive only server-derived reachable answers and projection; it MUST NOT trust or accept client route/active-path claims. The server action MUST re-resolve the registered definition/version before calling it.
(Previously: the RPC persisted answers and projection atomically, without an explicit branching trust boundary.)

#### Scenario: Branch answers persist atomically

- GIVEN server-resolved reachable `p_form_answers` and derived `p_invitation_config`
- WHEN RPC v2 executes
- THEN both are persisted with the four-row draft transaction, or neither is persisted

#### Scenario: Unreachable data never reaches RPC

- GIVEN a client payload containing answers outside the server-resolved route
- WHEN the server action validates
- THEN it rejects before RPC and creates no commercial rows

#### Scenario: RPC security remains private

- GIVEN an anon client submits route or answer data directly
- WHEN it attempts to execute the RPC
- THEN execution is denied and no rows or canonical answers are created
