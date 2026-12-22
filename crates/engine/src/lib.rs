//! Fixed 60 Hz Cozy Cats prototype. All positions use logical pixels.
#[cfg(any(target_arch = "wasm32", feature = "native"))]
mod author;
#[cfg(any(target_arch = "wasm32", feature = "native", test))]
mod drift;
pub mod motion;
#[cfg(target_arch = "wasm32")]
mod web;

const WIDTH: i32 = 384;
const FLOOR: i32 = 177;
const STEP: i32 = 24;
const PLATFORM: i32 = 56;

#[derive(Clone, Copy, PartialEq, Eq)]
#[repr(i32)]
enum Kind {
    Star = 1,
    Ledge,
    Flowers,
    Butterfly,
}

struct Placement {
    x: i32,
    y: i32,
    kind: Kind,
    collected: bool,
}

pub struct World {
    objects: Vec<Placement>,
    x: f64,
    y: f64,
    vy: f64,
    coyote: u8,
    buffered: u8,
    facing: i32,
    score: i32,
    crowded: bool,
    time: i32,
}

impl World {
    pub fn new(count: usize, crowded: bool) -> Self {
        // Sorted, so queries only visit the camera window. One screen repeats
        // every 16 placements. Decoration and game objects share the index.
        let objects = (0..count)
            .map(|i| {
                let x = i as i32 * STEP + 12;
                let (kind, y) = match i % 16 {
                    5 => (Kind::Ledge, 141),
                    9 => (Kind::Ledge, 104),
                    13 => (Kind::Ledge, 137),
                    4..=6 => (Kind::Star, 125),
                    8..=10 => (Kind::Star, 88),
                    12..=14 => (Kind::Star, 121),
                    3 | 7 | 11 => (Kind::Star, FLOOR - 9),
                    _ => (Kind::Flowers, FLOOR),
                };
                Placement {
                    x,
                    y,
                    kind,
                    collected: false,
                }
            })
            .collect();
        Self {
            objects,
            x: 48.,
            y: FLOOR.into(),
            vy: 0.,
            coyote: 5,
            buffered: 0,
            facing: 1,
            score: 0,
            crowded,
            time: 0,
        }
    }

    fn end(&self) -> i32 {
        (self.objects.len() as i32 * STEP - WIDTH).max(0)
    }

    fn camera(&self) -> i32 {
        (self.x.round() as i32 - 120).clamp(0, self.end())
    }

    fn range(&self, left: i32, right: i32) -> std::ops::Range<usize> {
        let start = self.objects.partition_point(|o| o.x < left);
        let end = self.objects.partition_point(|o| o.x <= right);
        start..end
    }

    pub fn seek(&mut self, fraction: f64) {
        self.x = 48. + fraction.clamp(0., 1.) * f64::from(self.end() + WIDTH - 64);
        self.y = FLOOR.into();
        self.vy = 0.;
        self.coyote = 5;
        self.buffered = 0;
    }

    pub fn tick(&mut self, direction: i32, jump: bool) {
        self.time = (self.time + 1) % 3600;
        if direction != 0 {
            self.facing = direction.signum()
        }
        self.x = (self.x + direction.clamp(-1, 1) as f64 * 2.)
            .clamp(10., (self.end() + WIDTH - 10).into());
        if jump {
            self.buffered = 6
        }
        if self.buffered > 0 && self.coyote > 0 {
            self.vy = -5.35;
            self.buffered = 0;
            self.coyote = 0;
        }
        self.buffered = self.buffered.saturating_sub(1);
        self.coyote = self.coyote.saturating_sub(1);
        self.vy = (self.vy + 0.245).min(7.);
        let x = self.x as i32;
        let mut landing = f64::from(FLOOR);
        let nearby = self.range(x - PLATFORM / 2 - 5, x + PLATFORM / 2 + 5);
        for object in &self.objects[nearby.clone()] {
            if object.kind == Kind::Ledge && self.y <= object.y.into() {
                landing = landing.min(object.y.into());
            }
        }
        self.y += self.vy;
        if self.y >= landing {
            self.y = landing;
            self.vy = 0.;
            self.coyote = 5;
        }
        for o in &mut self.objects[nearby] {
            if o.kind == Kind::Star
                && !o.collected
                && (o.x - x).abs() <= 12
                && (o.y + 10 - self.y as i32).abs() <= 14
            {
                o.collected = true;
                self.score += 1;
            }
        }
    }

    // Snapshot for one draw. Reuse the same allocation across frames. See
    // scene.ts for the corresponding reader. No calls across WASM per object.
    pub fn snapshot(&self, out: &mut Vec<i32>) {
        let camera = self.camera();
        out.clear();
        out.extend([
            camera,
            self.x.round() as i32 - camera,
            self.y.round() as i32,
            self.facing,
            self.score,
            self.end() + WIDTH,
            self.time,
        ]);
        for o in &self.objects[self.range(camera - 32, camera + WIDTH + 32)] {
            if !o.collected {
                out.extend([o.kind as i32, o.x - camera, o.y])
            }
        }
        if self.crowded {
            for i in 0..400 {
                out.extend([
                    Kind::Butterfly as i32,
                    (i * 137 + self.time * (1 + i % 3)).rem_euclid(400) - 8,
                    28 + (i * 73) % 140,
                ]);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn collect_once_and_restart() {
        let mut world = World::new(100, false);
        for _ in 0..20 {
            world.tick(1, false)
        }
        for _ in 0..20 {
            world.tick(-1, false)
        }
        assert_eq!(world.score, 1);
        assert_eq!(World::new(100, false).score, 0);
    }
    #[test]
    fn jump_through_and_land_on_a_ledge() {
        let mut world = World::new(100, false);
        for tick in 0..45 {
            world.tick(1, tick == 6)
        }
        assert_eq!(world.y, 141.);
        world.tick(0, true);
        assert!(world.y < 141.);
    }
    #[test]
    fn cannot_jump_in_midair() {
        let mut a = World::new(100, false);
        let mut b = World::new(100, false);
        for tick in 0..22 {
            a.tick(0, true);
            b.tick(0, tick == 0)
        }
        assert_eq!(a.y, b.y);
    }
    #[test]
    fn far_edge_keeps_integer_precision_and_a_bounded_draw_list() {
        let mut world = World::new(100_000, false);
        let mut out = vec![];
        for position in [0., 0.5, 0.99, 1.] {
            world.seek(position);
            world.tick(1, false);
            world.snapshot(&mut out);
            assert!(out[1] > 0 && out[1] < WIDTH);
            assert!((16..=19).contains(&((out.len() - 7) / 3)));
        }
        assert_eq!(out[0], 2_400_000 - WIDTH);
        let len = out.len();
        world.crowded = true;
        world.snapshot(&mut out);
        assert_eq!(out.len(), len + 400 * 3)
    }
}
