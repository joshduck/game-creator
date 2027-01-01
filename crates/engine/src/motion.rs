//! Character motion for authored levels. Feet are the origin. Velocities are
//! pixels per second. Substeps keep fast objects from crossing a tile in a tick.
use std::collections::BTreeMap;
#[derive(Default)]
pub struct Motion {
    pub x: f64,
    pub y: f64,
    pub vy: f64,
    pub face: i32,
    pub width: i32,
    pub height: i32,
    pub airborne: bool,
    pub gravity: f64,
    pub player_scale: f64,
    pub slide: bool,
    grace: u8,
    buffer: u8,
    pub obstacles: Vec<Vec<[f64; 4]>>,
    tiles: BTreeMap<(i32, i32), bool>,
}
// Intersect a horizontal or vertical line with the expanded convex solid.
// Parallel contact is allowed so the player can slide along the edge.
fn limits(axes: &[[f64; 4]], fixed: f64, vertical: bool) -> Option<(f64, f64)> {
    let mut lo = f64::NEG_INFINITY;
    let mut hi = f64::INFINITY;
    for &[x, y, min, max] in axes {
        let (a, b) = if vertical { (y, x) } else { (x, y) };
        let offset = b * fixed;
        if a.abs() < 1e-10 {
            if offset <= min + 1e-8 || offset >= max - 1e-8 {
                return None;
            }
            continue;
        }
        let u = (min - offset) / a;
        let v = (max - offset) / a;
        lo = lo.max(u.min(v));
        hi = hi.min(u.max(v));
        if hi <= lo + 1e-8 {
            return None;
        }
    }
    Some((lo, hi))
}
// Only search when already inside a solid. Prefer up in a tie so a character
// placed in the floor comes to rest on it. Diagonals also cover inside corners.
// Bound the search even for malformed levels with no reachable free space.
fn separation(mut clear: impl FnMut(f64, f64) -> bool) -> Option<(f64, f64)> {
    use std::f64::consts::FRAC_1_SQRT_2 as d;
    const DIRECTIONS: [(f64, f64); 8] = [
        (0., -1.),
        (-1., 0.),
        (1., 0.),
        (0., 1.),
        (-d, -d),
        (d, -d),
        (-d, d),
        (d, d),
    ];
    for radius in 1..=128 {
        let mut best = None;
        let mut nearest = radius as f64;
        for (dx, dy) in DIRECTIONS {
            if !clear(dx * nearest, dy * nearest) {
                continue;
            }
            // Refine exits in the same pixel band so a diagonal face wins
            // over a slightly longer horizontal or vertical correction.
            let mut low = (radius - 1) as f64;
            let mut high = nearest;
            for _ in 0..10 {
                let mid = (low + high) / 2.;
                if clear(dx * mid, dy * mid) {
                    high = mid;
                } else {
                    low = mid;
                }
            }
            if best.is_none() || high < nearest - 0.001 {
                nearest = high;
                best = Some((dx, dy));
            }
        }
        if let Some((dx, dy)) = best {
            // Match the tile probes' small foot inset at whole pixel edges.
            let step = if nearest > 0.989 { 1. } else { nearest };
            return Some((dx * step, dy * step));
        }
    }
    None
}

impl Motion {
    fn embedded(&self, x: f64, y: f64) -> bool {
        self.blocked(x, y)
            || self.obstacles.iter().any(|axes| {
                axes.iter().all(|&[nx, ny, lo, hi]| {
                    let projection = nx * x + ny * y;
                    projection > lo + 1e-8 && projection < hi - 1e-8
                })
            })
    }

    fn recover(&mut self) -> bool {
        if !self.embedded(self.x, self.y) {
            return false;
        }
        let margin = 9. * self.player_scale;
        let Some((dx, dy)) = separation(|dx, dy| {
            let (x, y) = (self.x + dx, self.y + dy);
            x >= margin
                && x <= self.width as f64 - margin
                && y >= 18. * self.player_scale
                && y <= self.height as f64
                && !self.embedded(x, y)
        }) else {
            return false;
        };
        self.x += dx;
        self.y += dy;
        self.vy = 0.;
        true
    }

    pub fn spawn(x: f64, y: f64, width: i32) -> Self {
        Self {
            x,
            y,
            width,
            height: 216,
            player_scale: 1.,
            face: 1,
            gravity: 900.,
            ..Default::default()
        }
    }
    pub fn clear_tiles(&mut self) {
        self.tiles.clear();
    }
    pub fn tile(&mut self, key: i32, solid: bool) {
        self.tile_at(key / 16, key % 16, solid);
    }
    pub fn tile_at(&mut self, column: i32, row: i32, solid: bool) {
        self.tiles.insert((column, row), solid);
    }
    fn solid(&self, x: f64, y: f64) -> bool {
        if x < 0. || !(0.0..self.height as f64).contains(&y) {
            return false;
        }
        self.tiles.get(&(x as i32 / 16, y as i32 / 16)) == Some(&true)
    }
    fn blocked(&self, x: f64, y: f64) -> bool {
        let scale = self.player_scale;
        if scale == 1. {
            return [-7., 7.].iter().any(|dx| {
                [-18., -9., -0.01]
                    .iter()
                    .any(|dy| self.solid(x + dx, y + dy))
            });
        }
        // Large players can span several tiles. Include the cells between the sides.
        self.columns(x).any(|col| {
            let top = ((y - 18. * scale) / 16.).floor() as i32;
            let bottom = ((y - 0.01) / 16.).floor() as i32;
            (top..=bottom).any(|row| self.tiles.get(&(col, row)) == Some(&true))
        })
    }
    // Probe one axis at a time, at most one pixel per segment. Check the
    // entire segment against thin or sloping solids as well as the tile grid.
    fn clear_step(&self, x: f64, y: f64, dx: f64, dy: f64) -> bool {
        let margin = 9. * self.player_scale;
        if x + dx < margin
            || x + dx > self.width as f64 - margin
            || y + dy < 18. * self.player_scale
            || y + dy > self.height as f64
            || self.blocked(x + dx, y + dy)
        {
            return false;
        }
        let (fixed, from, to) = if dx == 0. {
            (x, y, y + dy)
        } else {
            (y, x, x + dx)
        };
        self.obstacles.iter().all(|axes| {
            limits(axes, fixed, dx == 0.)
                .is_none_or(|(lo, hi)| from.max(to) <= lo + 1e-8 || from.min(to) >= hi - 1e-8)
        })
    }

    // Search both sides nearest first. Spend only this substep's movement
    // budget sideways, then let normal collision resolution try again.
    fn slide_past_corner(&mut self, dx: f64, dy: f64) -> bool {
        let step = dx.abs() + dy.abs();
        let mut open = [true, true];
        for distance in 0..4 {
            for (i, sign) in [-1., 1.].into_iter().enumerate() {
                if !open[i] {
                    continue;
                }
                let (sx, sy) = if dx == 0. { (sign, 0.) } else { (0., sign) };
                let x = self.x + sx * distance as f64;
                let y = self.y + sy * distance as f64;
                if !self.clear_step(x, y, sx, sy) {
                    open[i] = false;
                } else if self.clear_step(x + sx, y + sy, dx, dy) {
                    self.x += sx * step;
                    self.y += sy * step;
                    return true;
                }
            }
        }
        false
    }

    fn columns(&self, x: f64) -> std::ops::RangeInclusive<i32> {
        let half = 7. * self.player_scale;
        ((x - half) / 16.).floor() as i32..=((x + half) / 16.).floor() as i32
    }
    #[cfg(test)]
    pub fn step(
        &mut self,
        dx: i32,
        dy: i32,
        pressed: bool,
        speed: f64,
        jump: f64,
        flying: bool,
    ) -> bool {
        self.step_axes(dx, dy, pressed, [speed, speed], jump, flying)
    }
    pub fn step_axes(
        &mut self,
        dx: i32,
        dy: i32,
        pressed: bool,
        speeds: [f64; 2],
        jump: f64,
        flying: bool,
    ) -> bool {
        if self.recover() {
            self.grace = 0;
            self.buffer = 0;
            self.airborne = true;
            return false;
        }
        self.grace = self.grace.saturating_sub(1);
        self.buffer = if pressed {
            6
        } else {
            self.buffer.saturating_sub(1)
        };
        let leaps = self.buffer > 0 && self.grace > 0 && !flying;
        if leaps {
            self.vy = -jump.clamp(0., 800.);
            self.grace = 0;
            self.buffer = 0;
        }
        let speed = speeds[0].clamp(0., 600.);
        self.vy = if flying {
            dy.clamp(-1, 1) as f64 * speeds[1].clamp(0., 600.)
        } else {
            (self.vy + self.gravity / 60.).min(480.)
        };
        if dx != 0 {
            self.face = dx.signum()
        }
        let margin = (9. * self.player_scale).min(self.width as f64 / 2.);
        let head = 18. * self.player_scale;
        let vx = dx.clamp(-1, 1) as f64 * speed;
        self.airborne = true;
        let steps = (vx.abs().max(self.vy.abs()) / 60.).ceil().max(1.) as i32;
        let assist = self.slide && flying && ((vx == 0.) != (self.vy == 0.));
        for _ in 0..steps {
            let (old_x, old_y, old_vy) = (self.x, self.y, self.vy);
            let mut x =
                (self.x + vx / 60. / steps as f64).clamp(margin, self.width as f64 - margin);
            for axes in &self.obstacles {
                if let Some((left, right)) = limits(axes, self.y, false) {
                    if self.x <= left + 1e-8 && x > left {
                        x = left;
                    }
                    if self.x >= right - 1e-8 && x < right {
                        x = right;
                    }
                }
            }
            if !self.blocked(x, self.y) {
                self.x = x
            }
            let mut y = self.y + self.vy / 60. / steps as f64;
            if y < head {
                y = head;
                self.vy = 0.;
            }
            if flying {
                y = y.min(self.height as f64)
            }
            if !flying && self.vy >= 0. && y < self.height as f64 {
                let row = y as i32 / 16;
                let top = (row * 16) as f64;
                let floor = self
                    .columns(self.x)
                    .any(|col| self.tiles.contains_key(&(col, row)));
                // Match the foot inset in blocked() after fractional recovery.
                if floor && self.y <= top + 0.01 {
                    self.vy = 0.;
                    self.grace = 6;
                    self.airborne = false;
                    y = top;
                }
            }
            for axes in &self.obstacles {
                let Some((top, bottom)) = limits(axes, self.x, true) else {
                    continue;
                };
                if self.y <= top + 1e-8 && y >= top && self.vy >= 0. {
                    self.vy = 0.;
                    if !flying {
                        self.grace = 6;
                        self.airborne = false;
                    }
                    y = top;
                } else if self.y >= bottom - 1e-8 && y < bottom {
                    self.vy = 0.;
                    y = bottom;
                }
            }
            if !self.blocked(self.x, y) {
                self.y = y
            } else {
                self.vy = 0.
            }
            if assist {
                // Vertical collision normally cancels velocity, even on exact
                // contact. Keep the requested direction for remaining substeps.
                if self.x != old_x || self.y != old_y {
                    self.vy = old_vy;
                    continue;
                }
                let dt = 1. / (60. * steps as f64);
                if self.slide_past_corner(vx * dt, old_vy * dt) {
                    self.vy = old_vy;
                } else {
                    break;
                }
            }
        }
        leaps
    }
}

/// World coordinates are measured from the centre of the sprite's feet.
/// Followers share the player's tile map, but each has its own falling speed.
pub struct Follower {
    pub x: f64,
    pub y: f64,
    pub vy: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, PartialEq)]
#[repr(u8)]
pub enum Obstacle {
    Clear = 0,
    Wall = 1,
    Edge = 2,
    Recovering = 3,
}

impl Follower {
    fn blocked(&self, world: &Motion, x: f64, y: f64) -> bool {
        let left = x - self.width * 0.5;
        let right = x + self.width * 0.5;
        let top = y - self.height;
        if left < 0. || right > world.width as f64 || top < 0. || y > world.height as f64 {
            return true;
        }
        for row in top as i32 / 16..=(y - 0.001) as i32 / 16 {
            for col in left as i32 / 16..=(right - 0.001) as i32 / 16 {
                if world.tiles.get(&(col, row)) == Some(&true) {
                    return true;
                }
            }
        }
        false
    }

    fn recover(&mut self, world: &Motion) -> bool {
        // Walkers collide with solid tiles. Leave intentional off-map spawns
        // and falls to their normal movement and removal rules.
        if self.x < self.width / 2.
            || self.x > world.width as f64 - self.width / 2.
            || self.y < self.height
            || self.y > world.height as f64
            || !self.blocked(world, self.x, self.y)
        {
            return false;
        }
        let Some((dx, dy)) = separation(|dx, dy| !self.blocked(world, self.x + dx, self.y + dy))
        else {
            return false;
        };
        self.x += dx;
        self.y += dy;
        self.vy = 0.;
        true
    }

    fn floor(&self, world: &Motion, x: f64, y: f64) -> bool {
        x >= 0. && y >= 0. && world.tiles.contains_key(&(x as i32 / 16, y as i32 / 16))
    }

    pub fn step(&mut self, world: &Motion, speed: f64, fly: bool, top_down: bool) -> Obstacle {
        let dx = world.x - self.x;
        let dy = world.y - self.y;
        let stride = speed.clamp(0., 600.) / 60.;
        if fly || top_down {
            let distance = (dx * dx + dy * dy).sqrt();
            if distance == 0. || stride == 0. {
                return self.displace(world, 0., 0., fly, false, false);
            }
            let amount = (stride / distance).min(1.);
            return self.displace(world, dx * amount, dy * amount, fly, false, false);
        }
        self.displace(world, dx.clamp(-stride, stride), 0., false, true, true)
    }

    /// One frame of movement. The caller chooses displacement and collision policy.
    pub fn displace(
        &mut self,
        world: &Motion,
        dx: f64,
        dy: f64,
        fly: bool,
        gravity: bool,
        avoid_gaps: bool,
    ) -> Obstacle {
        if !fly && self.recover(world) {
            return Obstacle::Recovering;
        }
        if !gravity {
            self.vy = 0.;
            let before = (self.x, self.y);
            // The maximum stride is ten pixels, smaller than a solid cell.
            // Test each axis separately to slide along walls in top-down games.
            if avoid_gaps && dx != 0. && self.floor(world, self.x, self.y) {
                let x = self.x + dx;
                let toe = x + dx.signum() * (self.width * 0.5 - 0.01);
                if !self.floor(world, x, self.y) || !self.floor(world, toe, self.y) {
                    return Obstacle::Edge;
                }
            }
            if fly || !self.blocked(world, self.x + dx, self.y) {
                self.x += dx;
            }
            if fly || !self.blocked(world, self.x, self.y + dy) {
                self.y += dy;
            }
            return if before == (self.x, self.y) && (dx != 0. || dy != 0.) {
                Obstacle::Wall
            } else {
                Obstacle::Clear
            };
        }

        // A new walker may be placed above the ground or a few pixels inside it.
        if self.vy == 0. && self.floor(world, self.x, self.y) {
            self.y = (self.y / 16.).floor() * 16.;
        } else {
            self.vy = (self.vy + world.gravity / 60.).clamp(-900., 480.);
            let y = self.y + self.vy / 60.;
            let top = (y / 16.).floor() * 16.;
            if self.vy < 0. && (y < self.height || self.blocked(world, self.x, y)) {
                self.vy = 0.;
                return Obstacle::Wall;
            }
            if self.vy >= 0. && self.y <= top && self.floor(world, self.x, y) {
                self.y = top;
                self.vy = 0.;
            } else {
                self.y = y;
                return Obstacle::Clear;
            }
        }
        // Check the leading foot and the ground under
        // the centre. Even a wide sprite cannot span a one-cell gap.
        let movement = dx;
        let steps = movement.abs().ceil() as i32;
        for _ in 0..steps {
            let x = self.x + movement / steps as f64;
            let toe = x + movement.signum() * (self.width * 0.5 - 0.01);
            if avoid_gaps && (!self.floor(world, x, self.y) || !self.floor(world, toe, self.y)) {
                return Obstacle::Edge;
            }
            if self.blocked(world, x, self.y) {
                return Obstacle::Wall;
            }
            self.x = x;
        }
        Obstacle::Clear
    }
}

pub fn patrol(origin: f64, speed: f64, radius: f64, tick: u32) -> f64 {
    let r = radius.clamp(0., 4096.);
    if r == 0. {
        return origin;
    }
    let offset = (tick as f64 * speed.clamp(-600., 600.) / 60. + r).rem_euclid(4. * r);
    origin + r - (offset - 2. * r).abs()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn scaled_player_checks_the_whole_body_and_world_margin() {
        let mut m = Motion::spawn(92., 144., 384);
        m.player_scale = 4.;
        m.tile_at(5, 5, true);
        assert!(m.blocked(92., 144.));
        m.clear_tiles();
        m.x = 36.;
        m.step(-1, 0, false, 120., 0., true);
        assert_eq!(m.x, 36.);
        m.player_scale = 0.5;
        m.step(-1, 0, false, 120., 0., true);
        assert!(m.x < 36.);
    }
    #[test]
    fn pursuit_stops_at_a_gap_then_turns_and_stops_at_a_wall() {
        let mut world = Motion::spawn(300., 160., 384);
        for x in 0..24 {
            if x != 8 {
                world.tile_at(x, 10, false);
            }
        }
        world.tile_at(2, 9, true);
        let mut chaser = Follower {
            x: 80.,
            y: 80.,
            vy: 0.,
            width: 18.,
            height: 24.,
        };
        for _ in 0..60 {
            chaser.step(&world, 600., false, false);
        }
        assert_eq!((chaser.x, chaser.y), (119., 160.));
        assert_eq!(chaser.step(&world, 600., false, false), Obstacle::Edge);
        world.x = 3.;
        for _ in 0..60 {
            chaser.step(&world, 600., false, false);
        }
        assert_eq!((chaser.x, chaser.y), (57., 160.));
        assert_eq!(chaser.step(&world, 600., false, false), Obstacle::Wall);
        assert_eq!((world.x, world.y), (3., 160.));
    }
    #[test]
    fn flying_ignores_walls_and_stops_at_target_while_top_down_walkers_cannot_cross() {
        let mut world = Motion::spawn(120., 132., 384);
        for y in 0..14 {
            world.tile_at(4, y, true);
        }
        let mut enemy = Follower {
            x: 40.,
            y: 72.,
            vy: 0.,
            width: 16.,
            height: 16.,
        };
        enemy.step(&world, 300., false, true);
        assert_eq!((enemy.x, enemy.y), (44., 75.));
        for _ in 0..60 {
            enemy.step(&world, 300., false, true);
        }
        assert!(enemy.x <= 56.);
        assert!(enemy.y > 120.);
        for _ in 0..60 {
            enemy.step(&world, 300., true, true);
        }
        assert_eq!((enemy.x, enemy.y), (120., 132.));
    }
    #[test]
    fn lands_jumps_and_runs_off() {
        let mut m = Motion::spawn(40., 96., 384);
        m.tile(2 * 16 + 10, false);
        for _ in 0..60 {
            m.step(0, 0, false, 100., 300., false);
        }
        assert_eq!(m.y, 160.);
        assert!(m.step(0, 0, true, 100., 300., false));
        assert!(!m.step(0, 0, true, 100., 300., false));
        for _ in 0..70 {
            m.step(1, 0, false, 100., 300., false);
        }
        assert!(m.y > 216.);
    }
    #[test]
    fn gravity_scales_velocity_and_supports_an_upward_launch() {
        let mut world = Motion::spawn(60., 60., 384);
        world.gravity = 450.;
        world.step(0, 0, false, 0., 0., false);
        assert_eq!(world.vy, 7.5);
        world.tile_at(3, 8, true);
        let mut body = Follower {
            x: 56.,
            y: 80.,
            vy: 0.,
            width: 12.,
            height: 16.,
        };
        for _ in 0..60 {
            body.displace(&world, 0., 0., false, true, false);
        }
        assert_eq!((body.y, body.vy), (128., 0.));
        body.vy = -180.;
        body.displace(&world, 0., 0., false, true, false);
        assert!(body.y < 128.);
        world.gravity = 0.;
        body.vy = 0.;
        let y = body.y;
        body.displace(&world, 0., 0., false, true, false);
        assert_eq!(body.y, y);
    }

    #[test]
    fn wall_blocks_fast_actors_in_top_down_mode() {
        let mut m = Motion::spawn(40., 100., 384);
        m.tile(4 * 16 + 6, true);
        for _ in 0..10 {
            m.step(1, 0, false, 600., 0., true);
        }
        assert!(m.x < 58.);
        assert_eq!(m.y, 100.);
    }
    #[test]
    fn tall_world_tiles_do_not_collide_with_adjacent_columns() {
        let mut m = Motion::spawn(40., 260., 768);
        m.height = 512;
        m.tile_at(2, 24, false);
        assert!(!m.solid(50., 128.));
        m.tile_at(3, 8, true);
        assert!(m.solid(50., 128.));
        for _ in 0..90 {
            m.step(0, 0, false, 120., 330., false);
        }
        assert_eq!(m.y, 384.);
        assert!(m.step(0, 0, true, 120., 330., false));
        assert!(m.y < 384.);
        for _ in 0..90 {
            m.step(0, 1, false, 320., 0., true);
        }
        assert_eq!(m.y, 512.);
    }
    #[test]
    fn object_blocks_one_axis_and_supports_jump() {
        let mut body = Motion::spawn(30., 100., 384);
        body.obstacles
            .push(vec![[1., 0., 35., 69.], [0., 1., 70., 133.]]);
        body.step(1, 1, false, 600., 330., true);
        assert_eq!((body.x, body.y), (35., 110.));
        body.x = 50.;
        body.y = 69.;
        body.vy = 300.;
        body.step(0, 0, false, 100., 330., false);
        assert_eq!(body.y, 70.);
        assert!(!body.airborne);
        assert!(body.step(0, 0, true, 100., 330., false));
        assert!(body.y < 70.);
    }
    #[test]
    fn diamond_blocks_at_its_slope_and_allows_motion_past_the_corner() {
        let mut body = Motion::spawn(30., 96., 384);
        body.obstacles
            .push(vec![[1., 1., 130., 150.], [1., -1., -70., -50.]]);
        body.step(1, 0, false, 600., 330., true);
        assert_eq!(body.x, 34.);
        body.y = 90.;
        body.step(1, 0, false, 600., 330., true);
        assert_eq!(body.x, 44.);
    }
    #[test]
    fn slide_is_optional_and_uses_the_normal_step_budget() {
        let mut p = Motion::spawn(72., 83., 384);
        p.tile_at(5, 5, true);
        p.step(1, 0, false, 120., 0., true);
        assert_eq!((p.x, p.y), (72., 83.));
        p.slide = true;
        p.step(1, 0, false, 120., 0., true);
        assert_eq!((p.x, p.y), (72., 81.));
        p.step(1, 0, false, 120., 0., true);
        assert_eq!((p.x, p.y), (73., 80.));
        p.x = 103.;
        p.y = 111.;
        p.step(-1, 0, false, 600., 0., true);
        assert_eq!((p.x, p.y), (96., 114.));
    }

    #[test]
    fn slide_stops_at_flat_walls_and_never_crosses_a_thin_side_blocker() {
        let mut p = Motion::spawn(72., 85., 384);
        p.tile_at(5, 5, true);
        p.slide = true;
        p.step(1, 0, false, 600., 0., true);
        assert_eq!((p.x, p.y), (72., 85.));
        p.y = 83.;
        p.obstacles
            .push(vec![[1., 0., 70., 76.], [0., 1., 81.2, 81.4]]);
        p.step(1, 0, false, 600., 0., true);
        assert_eq!((p.x, p.y), (72., 83.));
    }

    #[test]
    fn slide_works_vertically_and_follows_a_diamond_without_entering_it() {
        let mut p = Motion::spawn(98., 80., 384);
        p.slide = true;
        p.obstacles
            .push(vec![[1., 0., 80., 100.], [0., 1., 80., 100.]]);
        p.step(0, 1, false, 600., 0., true);
        assert_eq!((p.x, p.y), (100., 88.));
        p.obstacles.clear();
        p.obstacles
            .push(vec![[1., 1., 130., 150.], [1., -1., -70., -50.]]);
        p.x = 30.;
        p.y = 96.;
        for _ in 0..20 {
            p.step(1, 0, false, 120., 0., true);
            assert!(p.x + p.y <= 130. || p.x - p.y >= -50.);
        }
        assert!(p.x > 50.);
        assert_eq!(p.y, 90.);
    }

    #[test]
    fn slide_leaves_diagonal_input_and_platform_physics_alone() {
        for (dy, flying) in [(1, true), (0, false)] {
            let mut p = Motion::spawn(72., 83., 384);
            p.tile_at(5, 5, true);
            let mut assisted = Motion::spawn(72., 83., 384);
            assisted.tile_at(5, 5, true);
            assisted.slide = true;
            for _ in 0..10 {
                p.step(1, dy, false, 120., 0., flying);
                assisted.step(1, dy, false, 120., 0., flying);
                assert_eq!((assisted.x, assisted.y, assisted.vy), (p.x, p.y, p.vy));
            }
        }
    }

    #[test]
    fn embedded_player_settles_on_floor_without_launch_or_jitter() {
        let mut p = Motion::spawn(88., 84., 384);
        p.tile_at(5, 5, true);
        p.vy = 400.;
        for tick in 1..=12 {
            p.step(0, 0, false, 120., 330., false);
            assert_eq!((p.x, p.y, p.vy), (88., (84. - tick as f64).max(80.), 0.));
        }
        assert!(!p.airborne);
        p.y = 80.45;
        p.step(0, 0, false, 120., 330., false);
        p.step(0, 0, false, 120., 330., false);
        assert_eq!(p.y, 80.);
        assert!(p.step(0, 0, true, 120., 330., false));
    }

    #[test]
    fn solid_overlap_is_corrected_even_at_rest_and_respects_other_walls() {
        let mut p = Motion::spawn(81.25, 86., 384);
        p.obstacles
            .push(vec![[1., 0., 80., 85.], [0., 1., 72., 108.]]);
        // Another wall covers the closer (left) exit.
        p.obstacles
            .push(vec![[1., 0., 50., 81.], [0., 1., 72., 108.]]);
        for _ in 0..6 {
            let before = p.x;
            p.step(0, 0, false, 0., 0., true);
            assert!((0. ..=1.).contains(&(p.x - before)));
            assert_eq!((p.y, p.vy), (86., 0.));
        }
        assert_eq!(p.x, 85.);
        p.step(1, 0, false, 120., 0., true);
        assert_eq!(p.x, 87.);
    }

    #[test]
    fn diamond_recovery_is_bounded_and_stops_at_contact() {
        let mut p = Motion::spawn(40., 100., 384);
        p.obstacles
            .push(vec![[1., 1., 130., 150.], [1., -1., -70., -50.]]);
        for _ in 0..15 {
            let (x, y) = (p.x, p.y);
            p.step(0, 0, false, 0., 0., true);
            assert!((p.x - x).hypot(p.y - y) <= 1.00001);
        }
        assert!(!p.embedded(p.x, p.y));
        assert!((p.x - 40.).hypot(p.y - 100.) < 7.08);
    }

    #[test]
    fn walkers_ease_out_of_tiles_but_flying_characters_pass_through() {
        let mut world = Motion::spawn(150., 96., 384);
        world.tile_at(5, 5, true);
        let mut walker = Follower {
            x: 76.,
            y: 96.,
            vy: 0.,
            width: 16.,
            height: 16.,
        };
        for x in (72..76).rev() {
            assert_eq!(walker.step(&world, 60., false, true), Obstacle::Recovering);
            assert_eq!((walker.x, walker.y, walker.vy), (x as f64, 96., 0.));
        }
        assert_eq!(walker.step(&world, 60., false, true), Obstacle::Wall);
        walker.step(&world, 60., true, true);
        assert_eq!(walker.x, 73.);
    }

    #[test]
    fn patrol_stays_in_range() {
        for tick in 0..10000 {
            assert!((60.0..=80.0).contains(&patrol(70., -112., 10., tick)))
        }
    }
}
