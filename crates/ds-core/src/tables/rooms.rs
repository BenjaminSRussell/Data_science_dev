//! Table from `src/js/game/locations/RoomSystem.js` (data tier): the rooms of each location.
//!
//! `RoomSystem.initializeRooms` calls the getter on every construction, so each
//! instance still gets its own fresh room objects, as the old inline literals did.
//! The `Map`, the lookups and `enterRoom` stay in JS.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One interactive feature in a room, fields in the JS key order.
#[derive(Serialize)]
pub struct Feature {
    pub id: &'static str,
    pub name: &'static str,
    pub action: &'static str,
}

/// One room, fields in the JS key order.
#[derive(Serialize)]
pub struct Room {
    pub id: &'static str,
    pub location: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub features: &'static [Feature],
}

/// Every room, in the order `initializeRooms` adds them to the `Map`.
pub const ROOMS: [Room; 12] = [
    // Apartment rooms
    Room {
        id: "apartment_living_room",
        location: "home",
        name: "Living Room",
        description: "Your shared living space",
        features: &[
            Feature {
                id: "couch",
                name: "Couch",
                action: "rest",
            },
            Feature {
                id: "tv",
                name: "TV",
                action: "entertainment",
            },
            Feature {
                id: "coffee_table",
                name: "Coffee Table",
                action: "work",
            },
            Feature {
                id: "window",
                name: "Window",
                action: "view",
            },
        ],
    },
    Room {
        id: "apartment_bedroom",
        location: "home",
        name: "Bedroom",
        description: "Your private bedroom",
        features: &[
            Feature {
                id: "bed",
                name: "Bed",
                action: "sleep",
            },
            Feature {
                id: "desk",
                name: "Desk",
                action: "work",
            },
            Feature {
                id: "closet",
                name: "Closet",
                action: "dress",
            },
            Feature {
                id: "window",
                name: "Window",
                action: "view",
            },
        ],
    },
    Room {
        id: "apartment_kitchen",
        location: "home",
        name: "Kitchen",
        description: "Shared kitchen area",
        features: &[
            Feature {
                id: "stove",
                name: "Stove",
                action: "cook",
            },
            Feature {
                id: "refrigerator",
                name: "Refrigerator",
                action: "eat",
            },
            Feature {
                id: "sink",
                name: "Sink",
                action: "clean",
            },
            Feature {
                id: "table",
                name: "Dining Table",
                action: "eat",
            },
        ],
    },
    Room {
        id: "apartment_bathroom",
        location: "home",
        name: "Bathroom",
        description: "Shared bathroom",
        features: &[
            Feature {
                id: "shower",
                name: "Shower",
                action: "clean",
            },
            Feature {
                id: "sink",
                name: "Sink",
                action: "clean",
            },
            Feature {
                id: "mirror",
                name: "Mirror",
                action: "groom",
            },
        ],
    },
    // Coffee Shop rooms
    Room {
        id: "coffee_shop_main",
        location: "coffee_shop",
        name: "Main Area",
        description: "The main seating area",
        features: &[
            Feature {
                id: "counter",
                name: "Counter",
                action: "order",
            },
            Feature {
                id: "table_1",
                name: "Table 1",
                action: "sit",
            },
            Feature {
                id: "table_2",
                name: "Table 2",
                action: "sit",
            },
            Feature {
                id: "wifi",
                name: "WiFi",
                action: "connect",
            },
        ],
    },
    Room {
        id: "coffee_shop_back",
        location: "coffee_shop",
        name: "Back Room",
        description: "Quiet back area",
        features: &[
            Feature {
                id: "quiet_table",
                name: "Quiet Table",
                action: "work",
            },
            Feature {
                id: "outlet",
                name: "Power Outlet",
                action: "charge",
            },
            Feature {
                id: "bookshelf",
                name: "Bookshelf",
                action: "read",
            },
        ],
    },
    // Office rooms
    Room {
        id: "office_main",
        location: "office",
        name: "Main Office",
        description: "Open office space",
        features: &[
            Feature {
                id: "workstation",
                name: "Your Workstation",
                action: "work",
            },
            Feature {
                id: "printer",
                name: "Printer",
                action: "print",
            },
            Feature {
                id: "whiteboard",
                name: "Whiteboard",
                action: "plan",
            },
        ],
    },
    Room {
        id: "office_meeting",
        location: "office",
        name: "Meeting Room",
        description: "Conference room",
        features: &[
            Feature {
                id: "conference_table",
                name: "Conference Table",
                action: "meet",
            },
            Feature {
                id: "projector",
                name: "Projector",
                action: "present",
            },
            Feature {
                id: "whiteboard",
                name: "Whiteboard",
                action: "plan",
            },
        ],
    },
    // University rooms
    Room {
        id: "university_classroom",
        location: "university",
        name: "Classroom",
        description: "Lecture hall",
        features: &[
            Feature {
                id: "desk",
                name: "Student Desk",
                action: "learn",
            },
            Feature {
                id: "whiteboard",
                name: "Whiteboard",
                action: "notes",
            },
            Feature {
                id: "projector",
                name: "Projector",
                action: "watch",
            },
        ],
    },
    Room {
        id: "university_library",
        location: "university",
        name: "Library",
        description: "Study area",
        features: &[
            Feature {
                id: "study_carrel",
                name: "Study Carrel",
                action: "study",
            },
            Feature {
                id: "books",
                name: "Books",
                action: "read",
            },
            Feature {
                id: "computer",
                name: "Computer",
                action: "research",
            },
        ],
    },
    // Bank rooms
    Room {
        id: "bank_lobby",
        location: "bank",
        name: "Lobby",
        description: "Main banking area",
        features: &[
            Feature {
                id: "teller",
                name: "Teller",
                action: "transact",
            },
            Feature {
                id: "atm",
                name: "ATM",
                action: "withdraw",
            },
            Feature {
                id: "waiting",
                name: "Waiting Area",
                action: "wait",
            },
        ],
    },
    Room {
        id: "bank_private",
        location: "bank",
        name: "Private Office",
        description: "Private banking services",
        features: &[
            Feature {
                id: "advisor",
                name: "Financial Advisor",
                action: "advice",
            },
            Feature {
                id: "desk",
                name: "Desk",
                action: "discuss",
            },
            Feature {
                id: "documents",
                name: "Documents",
                action: "review",
            },
        ],
    },
];

/// `ROOMS` as a fresh plain JS array of plain objects.
#[wasm_bindgen(js_name = tableRooms)]
pub fn table_rooms() -> Result<JsValue, JsValue> {
    super::to_js(&ROOMS[..])
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn twelve_rooms_forty_features_unique_ids() {
        assert_eq!(ROOMS.len(), 12);
        assert_eq!(ROOMS.iter().map(|r| r.features.len()).sum::<usize>(), 40);
        let ids: HashSet<_> = ROOMS.iter().map(|r| r.id).collect();
        assert_eq!(ids.len(), ROOMS.len());
        for r in &ROOMS {
            let f: HashSet<_> = r.features.iter().map(|f| f.id).collect();
            assert_eq!(f.len(), r.features.len(), "duplicate feature id in {}", r.id);
        }
    }

    #[test]
    fn known_row() {
        let r = &ROOMS[11];
        assert_eq!(r.id, "bank_private");
        assert_eq!(r.location, "bank");
        assert_eq!(r.name, "Private Office");
        assert_eq!(r.features[0].name, "Financial Advisor");
        assert_eq!(r.features[2].action, "review");
    }
}
