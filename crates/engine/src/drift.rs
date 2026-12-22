//! Free motion uses the same bottom-centre anchor as the editor. Edges are the
//! level bounds, independent of the camera. This movement ignores painted tiles.
#[derive(Clone, Copy, PartialEq)]
pub enum Edge {
    Bounce,
    Wrap,
    Remove,
    Stop,
}

pub struct Axis {
    pub position: f64,
    pub velocity: f64,
    pub acceleration: f64,
    pub low: f64,
    pub high: f64,
}

impl Axis {
    /// Return -1 on crossing the low edge, 1 at the high edge, 0 otherwise.
    pub fn step(&mut self, edge: Edge) -> i8 {
        const DT: f64 = 1. / 60.;
        let resting = self.velocity == 0.;
        let start = self.position.clamp(self.low, self.high);
        self.velocity = (self.velocity + self.acceleration * DT).clamp(-960., 960.);
        let next = start + self.velocity * DT;
        let (side, limit, opposite) = if next <= self.low && self.velocity < 0. {
            (-1, self.low, self.high)
        } else if next >= self.high && self.velocity > 0. {
            (1, self.high, self.low)
        } else {
            self.position = next;
            return 0;
        };
        // A resting object pushed into the same edge stays there quietly.
        if start == limit && resting && matches!(edge, Edge::Stop | Edge::Bounce) {
            self.velocity = 0.;
            self.position = limit;
            return 0;
        }
        self.position = match edge {
            Edge::Bounce => {
                self.velocity = -self.velocity;
                limit - (next - limit)
            }
            Edge::Wrap => opposite + (next - limit),
            Edge::Remove => limit,
            Edge::Stop => {
                self.velocity = 0.;
                limit
            }
        };
        side
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn axis() -> Axis {
        Axis {
            position: 91.,
            velocity: 120.,
            acceleration: 0.,
            low: 8.,
            high: 92.,
        }
    }
    #[test]
    fn reflects_or_wraps_with_distance_left_over() {
        let mut x = axis();
        assert_eq!(x.step(Edge::Bounce), 1);
        assert_eq!((x.position, x.velocity), (91., -120.));
        x.position = 9.;
        assert_eq!(x.step(Edge::Wrap), -1);
        assert_eq!((x.position, x.velocity), (91., -120.));
    }
    #[test]
    fn acceleration_and_resting_contact() {
        let mut y = Axis {
            velocity: 0.,
            acceleration: 360.,
            ..axis()
        };
        assert_eq!(y.step(Edge::Stop), 0);
        assert_eq!(y.velocity, 6.);
        for _ in 0..10 {
            y.step(Edge::Stop);
        }
        assert_eq!(y.step(Edge::Stop), 0);
        assert_eq!((y.position, y.velocity), (92., 0.));
        y.velocity = -60.;
        assert_eq!(y.step(Edge::Stop), 0);
        assert!(y.position < 92.);
    }
    #[test]
    fn a_shot_at_the_edge_can_launch_inward() {
        let mut x = Axis {
            position: 0.,
            ..axis()
        };
        assert_eq!(x.step(Edge::Remove), 0);
        assert_eq!(x.position, 10.);
        x.velocity = -120.;
        assert_eq!(x.step(Edge::Remove), -1);
        assert_eq!(x.position, 8.);
    }
}
