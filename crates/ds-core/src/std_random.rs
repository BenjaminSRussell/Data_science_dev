//! Bit-exact ports of the C++ standard-library random numbers the old
//! Emscripten core used, so seeded runs replay identically:
//! `std::mt19937`, and libstdc++'s `uniform_int_distribution<int>` and
//! `uniform_real_distribution<double>` (GCC 11+ algorithms).

/// `std::mt19937` (32-bit Mersenne Twister).
#[derive(Clone)]
pub struct Mt19937 {
    state: [u32; 624],
    index: usize,
}

impl Mt19937 {
    /// `std::mt19937::seed(value)`.
    pub fn new(seed: u32) -> Self {
        let mut state = [0u32; 624];
        state[0] = seed;
        for i in 1..624 {
            let prev = state[i - 1];
            state[i] = 1_812_433_253u32
                .wrapping_mul(prev ^ (prev >> 30))
                .wrapping_add(i as u32);
        }
        Self { state, index: 624 }
    }

    fn twist(&mut self) {
        for i in 0..624 {
            let y = (self.state[i] & 0x8000_0000) | (self.state[(i + 1) % 624] & 0x7fff_ffff);
            let mut next = self.state[(i + 397) % 624] ^ (y >> 1);
            if y & 1 != 0 {
                next ^= 0x9908_b0df;
            }
            self.state[i] = next;
        }
        self.index = 0;
    }

    /// Next 32-bit output (`operator()`).
    pub fn next_u32(&mut self) -> u32 {
        if self.index >= 624 {
            self.twist();
        }
        let mut y = self.state[self.index];
        self.index += 1;
        y ^= y >> 11;
        y ^= (y << 7) & 0x9d2c_5680;
        y ^= (y << 15) & 0xefc6_0000;
        y ^ (y >> 18)
    }

    /// `std::uniform_int_distribution<int>(lo, hi)(rng)`; `lo <= hi`.
    pub fn uniform_int(&mut self, lo: i32, hi: i32) -> i32 {
        let range = (i64::from(hi) - i64::from(lo)) as u64;
        let offset = if range == u64::from(u32::MAX) {
            u64::from(self.next_u32())
        } else {
            // Lemire's nearly divisionless method (libstdc++ _S_nd)
            let n = (range + 1) as u32;
            let mut product = u64::from(self.next_u32()) * u64::from(n);
            let mut low = product as u32;
            if low < n {
                let threshold = n.wrapping_neg() % n;
                while low < threshold {
                    product = u64::from(self.next_u32()) * u64::from(n);
                    low = product as u32;
                }
            }
            product >> 32
        };
        (i64::from(lo) + offset as i64) as i32
    }

    /// `std::generate_canonical<double, 53>(rng)`: two draws, in [0, 1).
    pub fn canonical(&mut self) -> f64 {
        let first = f64::from(self.next_u32());
        let second = f64::from(self.next_u32());
        let r = 4_294_967_296.0;
        let sum = first + second * r;
        let ret = sum / (r * r);
        if ret >= 1.0 { 1.0 - f64::EPSILON / 2.0 } else { ret }
    }

    /// `std::uniform_real_distribution<double>(a, b)(rng)`.
    pub fn uniform_real(&mut self, a: f64, b: f64) -> f64 {
        self.canonical() * (b - a) + a
    }
}

/// A seed from the platform's randomness, standing in for `std::random_device`.
pub fn entropy_seed() -> u32 {
    #[cfg(target_arch = "wasm32")]
    {
        (js_sys::Math::random() * 4_294_967_296.0) as u32
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        use std::hash::{BuildHasher, Hasher};
        use std::sync::atomic::{AtomicU64, Ordering};
        static COUNTER: AtomicU64 = AtomicU64::new(0);
        let mut h = std::collections::hash_map::RandomState::new().build_hasher();
        h.write_u64(COUNTER.fetch_add(1, Ordering::Relaxed));
        h.finish() as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mt19937_reference_value() {
        // The C++ standard requires the 10000th output of a default-seeded
        // mt19937 (seed 5489) to be 4123659995
        let mut rng = Mt19937::new(5489);
        let mut v = 0;
        for _ in 0..10_000 {
            v = rng.next_u32();
        }
        assert_eq!(v, 4_123_659_995);
    }

    #[test]
    fn uniform_int_bounds() {
        let mut rng = Mt19937::new(1);
        for _ in 0..10_000 {
            let v = rng.uniform_int(-5, 5);
            assert!((-5..=5).contains(&v));
        }
        assert_eq!(rng.uniform_int(7, 7), 7);
        let _ = rng.uniform_int(i32::MIN, i32::MAX);
    }

    #[test]
    fn canonical_in_unit_interval() {
        let mut rng = Mt19937::new(9);
        for _ in 0..10_000 {
            let v = rng.canonical();
            assert!((0.0..1.0).contains(&v));
        }
    }
}
