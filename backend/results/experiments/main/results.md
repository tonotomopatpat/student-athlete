# Recommender experiment

_Simulation only. Activity effects and student behavior are assumed; results do not describe real learners._

Protocol, fixed before the run:

- Options are chosen on development populations only; held-out populations are used only for scoring.
- Development and held-out populations use different settings and different random seeds.
- Main measure: topics truly learned per study hour.
- Every policy meets the same simulated students (common random numbers).
- Results are paired differences with a 95% range; every variant tried is reported.

Students per population: 2000. Pretraining repeats per variant: 3.

## Result

Chosen on development populations: **combined** (options adopted: learning_rate_0.05, shrinking_exploration).
On held-out populations, against the mastery rule: +0.042 [+0.038, +0.045] topics per study hour, **better**.

## Every variant

Topics learned per study hour on held-out populations, and the paired difference from the mastery rule (mean [95% range]). Online means the table keeps learning, as in the app.

| Policy | Changes | Held-out per hour | Online vs rule | Frozen vs rule | Dev vs baseline |
|---|---|---|---|---|---|
| mastery_rule | | 0.191 | | | |
| random | | 0.214 | +0.023 [+0.018, +0.027] | | |
| fixed_sequence | | 0.212 | +0.020 [+0.016, +0.025] | | |
| baseline |  | 0.243 | +0.052 [+0.048, +0.056] | +0.034 [+0.030, +0.037] |  |
| reward_per_minute | reward=per_minute | 0.255 | +0.063 [+0.059, +0.068] | +0.057 [+0.053, +0.061] | -0.011 [-0.015, -0.008] |
| reward_reading_credit | reward=reading_credit | 0.254 | +0.062 [+0.058, +0.067] | +0.025 [+0.021, +0.028] | -0.002 [-0.005, +0.001] |
| reward_per_minute_reading_credit | reward=per_minute_reading_credit | 0.270 | +0.079 [+0.074, +0.083] | +0.058 [+0.054, +0.062] | -0.013 [-0.016, -0.009] |
| discount_0 | gamma=0.0 | 0.195 | +0.004 [+0.000, +0.008] | +0.005 [+0.002, +0.009] | -0.018 [-0.021, -0.015] |
| discount_0.5 | gamma=0.5 | 0.218 | +0.026 [+0.023, +0.030] | +0.018 [+0.014, +0.021] | -0.006 [-0.009, -0.003] |
| learning_rate_0.05 | alpha=0.05 | 0.258 | +0.066 [+0.062, +0.071] | +0.045 [+0.041, +0.048] | +0.010 [+0.007, +0.013] |
| learning_rate_0.3 | alpha=0.3 | 0.237 | +0.045 [+0.041, +0.049] | +0.030 [+0.026, +0.034] | -0.005 [-0.008, -0.002] |
| shrinking_exploration | shrinking_exploration=True | 0.243 | +0.051 [+0.047, +0.055] | +0.029 [+0.025, +0.033] | +0.021 [+0.017, +0.024] |
| no_starting_values | prior=False | 0.245 | +0.054 [+0.050, +0.058] | +0.048 [+0.043, +0.051] | -0.001 [-0.004, +0.002] |
| practice_count_in_state | practice_count=True | 0.241 | +0.050 [+0.046, +0.054] | +0.028 [+0.025, +0.032] | +0.002 [-0.001, +0.005] |
| pretrain_1000 | pretrain_students=1000 | 0.246 | +0.055 [+0.051, +0.059] | +0.035 [+0.031, +0.038] | +0.001 [-0.002, +0.004] |
| pretrain_20000 | pretrain_students=20000 | 0.247 | +0.056 [+0.052, +0.060] | +0.034 [+0.031, +0.038] | +0.002 [-0.002, +0.005] |
| pretrain_with_deadlines | pretrain_deadlines=True | 0.246 | +0.055 [+0.051, +0.059] | +0.046 [+0.042, +0.050] | -0.001 [-0.004, +0.002] |
| rule_until_20_visits | visit_gate=20 | 0.247 | +0.056 [+0.052, +0.060] | +0.040 [+0.036, +0.044] | +0.000 [-0.003, +0.003] |
| next_state_after_activity | next_time=after | 0.216 | +0.025 [+0.021, +0.029] | -0.001 [-0.004, +0.003] | -0.023 [-0.026, -0.020] |
| combined | alpha=0.05, shrinking_exploration=True | 0.233 | +0.042 [+0.038, +0.045] | +0.036 [+0.032, +0.039] | +0.029 [+0.025, +0.033] |

## Per population (topics per study hour)

| Policy | train_env | dev_population | shifted_env | practice_heavy_env | held_out_population |
|---|---|---|---|---|---|
| mastery_rule | 0.289 | 0.206 | 0.242 | 0.199 | 0.133 |
| random | 0.248 | 0.171 | 0.251 | 0.266 | 0.127 |
| fixed_sequence | 0.252 | 0.175 | 0.247 | 0.259 | 0.129 |
| baseline:online | 0.267 | 0.174 | 0.264 | 0.331 | 0.136 |
| baseline:frozen | 0.274 | 0.195 | 0.265 | 0.274 | 0.136 |
| reward_per_minute:online | 0.248 | 0.170 | 0.273 | 0.352 | 0.139 |
| reward_per_minute:frozen | 0.248 | 0.188 | 0.278 | 0.331 | 0.135 |
| reward_reading_credit:online | 0.267 | 0.171 | 0.276 | 0.342 | 0.143 |
| reward_reading_credit:frozen | 0.250 | 0.189 | 0.251 | 0.266 | 0.132 |
| reward_per_minute_reading_credit:online | 0.252 | 0.164 | 0.288 | 0.376 | 0.146 |
| reward_per_minute_reading_credit:frozen | 0.235 | 0.184 | 0.272 | 0.336 | 0.139 |
| discount_0:online | 0.236 | 0.169 | 0.219 | 0.245 | 0.122 |
| discount_0:frozen | 0.218 | 0.184 | 0.221 | 0.236 | 0.133 |
| discount_0.5:online | 0.257 | 0.173 | 0.244 | 0.279 | 0.130 |
| discount_0.5:frozen | 0.246 | 0.191 | 0.240 | 0.252 | 0.135 |
| learning_rate_0.05:online | 0.277 | 0.185 | 0.280 | 0.354 | 0.139 |
| learning_rate_0.05:frozen | 0.270 | 0.193 | 0.275 | 0.295 | 0.138 |
| learning_rate_0.3:online | 0.259 | 0.172 | 0.261 | 0.313 | 0.135 |
| learning_rate_0.3:frozen | 0.242 | 0.193 | 0.253 | 0.279 | 0.132 |
| shrinking_exploration:online | 0.292 | 0.190 | 0.269 | 0.316 | 0.142 |
| shrinking_exploration:frozen | 0.294 | 0.202 | 0.266 | 0.256 | 0.139 |
| no_starting_values:online | 0.268 | 0.171 | 0.267 | 0.334 | 0.136 |
| no_starting_values:frozen | 0.264 | 0.174 | 0.275 | 0.306 | 0.135 |
| practice_count_in_state:online | 0.266 | 0.178 | 0.265 | 0.319 | 0.140 |
| practice_count_in_state:frozen | 0.261 | 0.193 | 0.256 | 0.270 | 0.134 |
| pretrain_1000:online | 0.267 | 0.176 | 0.268 | 0.332 | 0.138 |
| pretrain_1000:frozen | 0.246 | 0.190 | 0.259 | 0.287 | 0.134 |
| pretrain_20000:online | 0.270 | 0.174 | 0.271 | 0.328 | 0.142 |
| pretrain_20000:frozen | 0.274 | 0.194 | 0.268 | 0.277 | 0.133 |
| pretrain_with_deadlines:online | 0.270 | 0.169 | 0.268 | 0.334 | 0.137 |
| pretrain_with_deadlines:frozen | 0.263 | 0.178 | 0.273 | 0.301 | 0.138 |
| rule_until_20_visits:online | 0.270 | 0.172 | 0.267 | 0.333 | 0.141 |
| rule_until_20_visits:frozen | 0.236 | 0.182 | 0.257 | 0.300 | 0.136 |
| next_state_after_activity:online | 0.231 | 0.164 | 0.235 | 0.286 | 0.129 |
| next_state_after_activity:frozen | 0.220 | 0.188 | 0.214 | 0.226 | 0.132 |
| combined:online | 0.295 | 0.204 | 0.274 | 0.274 | 0.151 |
| combined:frozen | 0.294 | 0.209 | 0.274 | 0.269 | 0.138 |
