from datetime import date, timedelta
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle

tasks = [
    ("Choose project, algorithm and unique feature", date(2026, 10, 29), date(2026, 10, 29)),
    ("Write project proposal", date(2026, 10, 29), date(2026, 11, 1)),
    ("Check gaps in existing rental platforms", date(2026, 11, 2), date(2026, 11, 8)),
    ("Project setup (backend, frontend, PostgreSQL, Redis)", date(2026, 11, 2), date(2026, 11, 6)),
    ("Database design", date(2026, 11, 6), date(2026, 11, 8)),
    ("Auth and roles: backend", date(2026, 11, 9), date(2026, 11, 13)),
    ("Auth: sign up and login screens", date(2026, 11, 13), date(2026, 11, 15)),
    ("Listings: create, edit, delete (backend)", date(2026, 11, 16), date(2026, 11, 22)),
    ("Search listings with filters (backend)", date(2026, 11, 23), date(2026, 11, 27)),
    ("Seed sample rooms in three cities", date(2026, 11, 27), date(2026, 11, 29)),
    ("Frontend: search, room detail, add listing", date(2026, 11, 30), date(2026, 12, 6)),
    ("Build road graph from OpenStreetMap", date(2026, 12, 7), date(2026, 12, 13)),
    ("Implement Dijkstra and travel-time ranking", date(2026, 12, 10), date(2026, 12, 20)),
    ("Redis caching of Dijkstra results", date(2026, 12, 21), date(2026, 12, 24)),
    ("Map view with room pins and route", date(2026, 12, 22), date(2026, 12, 29)),
    ("Fair price indicator", date(2026, 12, 28), date(2027, 1, 3)),
    ("Listing status flow and expiry", date(2027, 1, 4), date(2027, 1, 8)),
    ("Paid posting (payment test mode)", date(2027, 1, 6), date(2027, 1, 12)),
    ("Report a listing and auto-hide", date(2027, 1, 11), date(2027, 1, 14)),
    ("Admin page: reported queue and moderation", date(2027, 1, 13), date(2027, 1, 17)),
    ("Frontend: payment, report and admin screens", date(2027, 1, 18), date(2027, 1, 24)),
    ("Tenant to owner chat", date(2027, 1, 25), date(2027, 1, 31)),
    ("Frontend: chat screens", date(2027, 1, 29), date(2027, 2, 1)),
    ("Roommate profiles and match score (stretch)", date(2027, 2, 1), date(2027, 2, 4)),
    ("Frontend: roommate screens (stretch)", date(2027, 2, 3), date(2027, 2, 5)),
    ("Testing, demo data check and final report", date(2027, 2, 1), date(2027, 2, 7)),
]
deadline = date(2027, 2, 7)

chart_start = date(2026, 10, 26)   # Monday of the week containing 29 Oct
chart_end = date(2027, 2, 8)
week1 = date(2026, 11, 2)
BLUE = "#3F51A3"
INK = "#1f2430"
GRID = "#c9ced8"

n = len(tasks)
row_h = 0.42
fig_h = row_h * n + 2.0
fig = plt.figure(figsize=(17, fig_h), facecolor="#f4f6fa")
left_w, right_w = 0.36, 0.60
bottom = 0.05
height = 1 - 0.20
ax_l = fig.add_axes([0.02, bottom, left_w, height])
ax_r = fig.add_axes([0.02 + left_w, bottom, right_w, height], sharey=ax_l)

for ax in (ax_l, ax_r):
    ax.set_ylim(n + 1.6, -0.0)
    ax.set_facecolor("#ffffff")
    for s in ax.spines.values():
        s.set_visible(False)
    ax.set_xticks([])
    ax.set_yticks([])

# left table
ax_l.set_xlim(0, 100)
id_w = 7
ax_l.add_patch(Rectangle((0, 0), 100, 1.6, color="#ffffff"))
ax_l.text(id_w / 2, 0.85, "ID", ha="center", va="center", fontsize=12, weight="bold", color=INK)
ax_l.text(id_w + 2, 0.85, "Task", ha="left", va="center", fontsize=12, weight="bold", color=INK)
ax_l.plot([0, 100], [1.6, 1.6], color=INK, lw=1.6)
ax_l.plot([id_w, id_w], [0, n + 1.6], color=INK, lw=1.0)
for i, (name, s, e) in enumerate(tasks):
    y = 1.6 + i + 0.5
    ax_l.text(id_w / 2, y, str(i + 1), ha="center", va="center", fontsize=10, color=INK)
    ax_l.text(id_w + 2, y, name, ha="left", va="center", fontsize=10, color=INK)
    ax_l.plot([0, 100], [1.6 + i + 1, 1.6 + i + 1], color=INK, lw=0.7)
yd = 1.6 + n + 0.5
ax_l.text(id_w / 2, yd, str(n + 1), ha="center", va="center", fontsize=10, color=INK)
ax_l.text(id_w + 2, yd, "Submission deadline (7 Feb 2027)", ha="left", va="center", fontsize=10, weight="bold", color="#b3261e")
ax_l.plot([0, 100], [n + 1.6, n + 1.6], color=INK, lw=0.7)

# right chart
x0 = chart_start.toordinal()
x1 = chart_end.toordinal()
ax_r.set_xlim(x0, x1)

# month header
months = [(date(2026, 10, 26), "Oct"), (date(2026, 11, 1), "Nov"), (date(2026, 12, 1), "Dec"),
          (date(2027, 1, 1), "Jan"), (date(2027, 2, 1), "Feb")]
for idx, (d, label) in enumerate(months):
    start = max(d, chart_start).toordinal()
    end = (months[idx + 1][0] if idx + 1 < len(months) else chart_end).toordinal()
    end = min(end, x1)
    ax_r.text((start + end) / 2, 0.45, label, ha="center", va="center", fontsize=12, weight="bold", color=INK)
    ax_r.plot([end, end], [0, 1.6], color=INK, lw=1.0)
    ax_r.plot([end, end], [1.6, n + 1.6], color=GRID, lw=0.8)

# week header and grid
w = 1
d = week1
while d < chart_end:
    ax_r.text(d.toordinal() + 3.5, 1.15, f"W{w}", ha="center", va="center", fontsize=8.5, color="#4a5160")
    ax_r.plot([d.toordinal(), d.toordinal()], [0.9, n + 1.6], color=GRID, lw=0.5)
    d += timedelta(days=7)
    w += 1
ax_r.plot([x0, x1], [0.9, 0.9], color=GRID, lw=0.6)
ax_r.plot([x0, x1], [1.6, 1.6], color=INK, lw=1.6)
for i in range(n + 1):
    ax_r.plot([x0, x1], [1.6 + i + 1, 1.6 + i + 1], color="#e3e6ec", lw=0.6)

# bars
for i, (name, s, e) in enumerate(tasks):
    y = 1.6 + i + 0.5
    ax_r.add_patch(Rectangle((s.toordinal(), y - 0.27), e.toordinal() - s.toordinal() + 1, 0.54, color=BLUE, zorder=3))

# dependency arrows (finish to start, same style as the reference)
links = [(1, 2), (3, 4), (4, 5), (5, 6), (6, 7), (7, 8), (8, 9), (10, 11), (11, 12), (13, 14), (15, 16), (17, 18), (18, 19), (21, 22), (23, 24), (24, 25)]
for a, b in links:
    ea = tasks[a - 1][2].toordinal() + 1
    sb = tasks[b - 1][1].toordinal()
    ya = 1.6 + (a - 1) + 0.5
    yb = 1.6 + (b - 1) + 0.5
    xm = max(ea, sb - 0.6) if sb >= ea else ea + 0.6
    if sb >= ea:
        ax_r.plot([ea, ea + 0.7, ea + 0.7], [ya, ya, yb], color=BLUE, lw=0.9, zorder=2)
        ax_r.annotate("", xy=(sb, yb), xytext=(ea + 0.7, yb), arrowprops=dict(arrowstyle="-|>", color=BLUE, lw=0.9), zorder=2)

# deadline marker
dl = deadline.toordinal() + 0.5
ax_r.plot([dl, dl], [1.6, n + 1.6], color="#b3261e", lw=1.2, ls="--", zorder=2)
ax_r.scatter([dl], [yd], marker="D", s=70, color="#b3261e", zorder=4)

fig.text(0.5, 0.965, "Rental Room Finder with Roommate Matching: 14-week Gantt chart", ha="center", va="center", fontsize=15, weight="bold", color=INK)
fig.text(0.5, 0.935, "1 Nov 2026 to 7 Feb 2027 (stretch tasks can be cut if time runs short)", ha="center", va="center", fontsize=10, color="#4a5160")
fig.savefig("gantt_chart.png", dpi=170, facecolor=fig.get_facecolor())
print("saved")
