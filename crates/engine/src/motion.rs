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
    grace: u8,
    buffer: u8,
    pub obstacles: Vec<[f64; 4]>,
    tiles: BTreeMap<(i32, i32), bool>,
}
impl Motion {
    pub fn spawn(x: f64, y: f64, width: i32) -> Self {
        Self {
            x,
            y,
            width,
            height: 216,
            face: 1,
            gravity: 900.,
            ..Default::default()
        }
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
        [-7., 7.].iter().any(|dx| {
            [-18., -9., -0.01]
                .iter()
                .any(|dy| self.solid(x + dx, y + dy))
        })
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
        let vx = dx.clamp(-1, 1) as f64 * speed;
        self.airborne = true;
        let steps = (vx.abs().max(self.vy.abs()) / 60.).ceil().max(1.) as i32;
        for _ in 0..steps {
            let mut x = (self.x + vx / 60. / steps as f64).clamp(9., (self.width - 9) as f64);
            for &[left, top, right, bottom] in &self.obstacles {
                if self.y <= top || self.y - 18. >= bottom {
                    continue;
                }
                if self.x + 7. <= left && x + 7. > left {
                    x = left - 7.;
                }
                if self.x - 7. >= right && x - 7. < right {
                    x = right + 7.;
                }
            }
            if !self.blocked(x, self.y) {
                self.x = x
            }
            let mut y = self.y + self.vy / 60. / steps as f64;
            if y < 18. {
                y = 18.;
                self.vy = 0.;
            }
            if flying {
                y = y.min(self.height as f64)
            }
            if !flying && self.vy >= 0. && y < self.height as f64 {
                let row = y as i32 / 16;
                let top = (row * 16) as f64;
                let floor = [-7., 7.]
                    .iter()
                    .any(|dx| self.tiles.contains_key(&((self.x + dx) as i32 / 16, row)));
                if floor && self.y <= top {
                    self.vy = 0.;
                    self.grace = 6;
                    self.airborne = false;
                    y = top;
                }
            }
            for &[left, top, right, bottom] in &self.obstacles {
                if self.x + 7. <= left || self.x - 7. >= right {
                    continue;
                }
                if self.y <= top && y >= top && self.vy >= 0. {
                    self.vy = 0.;
                    if !flying {
                        self.grace = 6;
                        self.airborne = false;
                    }
                    y = top;
                } else if self.y - 18. >= bottom && y - 18. < bottom {
                    self.vy = 0.;
                    y = bottom + 18.;
                }
            }
            if !self.blocked(self.x, y) {
                self.y = y
            } else {
                self.vy = 0.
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
                self.vy = 0.;
                return Obstacle::Clear;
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
        body.obstacles.push([42., 70., 62., 115.]);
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
    fn patrol_stays_in_range() {
        for tick in 0..10000 {
            assert!((60.0..=80.0).contains(&patrol(70., -112., 10., tick)))
        }
    }
}
