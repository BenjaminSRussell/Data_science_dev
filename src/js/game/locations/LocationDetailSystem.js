/**
 * LocationDetailSystem.js
 * Manages detailed interiors for every location
 * Dozens of interactive features per location
 */


import { SLOTS_PER_DAY, TIME_SLOTS } from '../TimeManager.js';
import { locationSlotsAtLeastOne, locationEnergyCost, locationMoneyDebit } from '../../wasm/core.js';
import { LICENSES } from '../LegalSystem.js';
import { relationshipFeature } from '../settings/GameplaySettings.js';

// Payouts are the historical ones. Costs live in ACTION_COSTS so a debit is
// never returned until the player can pay it (#2065).
const ACTION_EFFECTS = {
    rest: { energy: 50, message: 'You rest and restore energy' },
    work: { skill: 1, message: 'You work on improving your skills' },
    computer: { info: true, message: 'You check your computer' },
    cook: { money: -5, energy: 10, message: 'You cook a meal' },
    read: { skill: 2, message: 'You read and learn' },
    coffee: { money: -3, energy: 20, message: 'You get coffee' },
    gossip: { relationship: 1, message: 'You chat with coworkers' },
    boss: { meeting: true, message: 'You meet with your boss' }
};

// Read takes more time and energy than work, so +2 skill is not a free upgrade.
const ACTION_COSTS = {
    rest: { timeSlots: 1, energyCost: 0 },
    work: { timeSlots: 1, energyCost: 10 },
    computer: { timeSlots: 1, energyCost: 5 },
    cook: { timeSlots: 1, energyCost: 0 },
    read: { timeSlots: 2, energyCost: 15 },
    coffee: { timeSlots: 1, energyCost: 0 },
    gossip: { timeSlots: 1, energyCost: 5 },
    boss: { timeSlots: 1, energyCost: 10 }
};

const DEFAULT_COST = { timeSlots: 1, energyCost: 0 };

const PHASE_START_SLOT = { morning: 0, afternoon: 2, evening: 4, night: 5 };

function finiteNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

// null (absent or non-finite) becomes NaN, which the Rust rule reads as absent
const asRustNumber = (v) => (v === null ? NaN : v);

export function slotsAtLeastOne(value, fallback) {
    return locationSlotsAtLeastOne(asRustNumber(finiteNumber(value)), asRustNumber(finiteNumber(fallback)));
}

export function energyCostOf(value, fallback) {
    return locationEnergyCost(asRustNumber(finiteNumber(value)), asRustNumber(finiteNumber(fallback)));
}

export function moneyDebit(feature, effectMoney) {
    const fromFeature = finiteNumber(feature?.moneyCost ?? (feature?.cost > 0 ? feature.cost : null));
    const fromEffect = finiteNumber(effectMoney);
    return locationMoneyDebit(asRustNumber(fromFeature), asRustNumber(fromEffect));
}

function slotIndex(value) {
    if (typeof value === 'string') {
        const key = value.trim().toLowerCase();
        if (Object.prototype.hasOwnProperty.call(PHASE_START_SLOT, key)) return PHASE_START_SLOT[key];
        const found = TIME_SLOTS.find(s => s.id === key || s.name.toLowerCase() === key);
        return found ? found.index : null;
    }
    const n = finiteNumber(value);
    return n === null ? null : Math.floor(n);
}


/**
 * Next City Hall license the player does not already hold.
 * Catalog prices stay in LegalSystem; this only picks which one to file.
 */
function nextCityLicense(system) {
    const legal = system.gameState?.legalSystem;
    return LICENSES.find(license => !legal?.hasLicense?.(license.id)) || null;
}

function cityHallLicense(system) {
    const next = nextCityLicense(system);
    if (!next) {
        return { info: true, message: 'You already hold every license City Hall offers.' };
    }
    if (typeof system.gameState?.legalSystem?.acquireLicense !== 'function') {
        return { info: true, message: `The license clerk is out. A ${next.name} would cost $${next.cost}.` };
    }
    return {
        licenseId: next.id,
        message: `You apply for a ${next.name} ($${next.cost}).`
    };
}

/**
 * Feature results for locations whose actions never matched the generic
 * rest/work/computer/cook/read/coffee/gossip/boss switch (#2064).
 * Keyed by feature id so shared verbs (buy, browse, talk, meet, eat)
 * stay specific to the room the player clicked.
 */
const LOCATION_FEATURE_ACTIONS = {
    flower_store: {
        counter: { money: -12, reputation: 1, message: 'You buy a bouquet at the flower shop' },
        display: { info: true, message: 'You browse the seasonal flower display' },
        plants: { money: -20, message: 'You buy a potted plant' },
        vases: { money: -8, message: 'You buy a vase' }
    },
    networking_bar: {
        bar: { money: -6, energy: 10, message: 'You order a drink at the Data Lounge' },
        booth: { energy: 5, message: 'You take a booth and catch your breath' },
        networking_area: { reputation: 2, skill: 1, message: 'You trade contacts with other professionals' },
        bartender: { reputation: 1, message: 'You chat with the bartender about who is hiring' }
    },
    stock_exchange: {
        trading_floor: { skill: 1, message: 'You watch the trading floor' },
        terminal: { skill: 1, openScreen: 'screen-stock-market', message: 'You step up to a trading terminal' },
        analyst_desk: { skill: 2, message: 'You go over the analyst notes' },
        meeting_room: { reputation: 1, message: 'You sit in on a market meeting' }
    },
    city_hall: {
        reception: { info: true, message: 'You check in at City Hall reception' },
        license_office: cityHallLicense,
        waiting_room: { energy: -5, message: 'You wait for your number to be called' },
        records: { skill: 1, message: 'You pull public records and take notes' }
    },
    mall: {
        clothing_store: { money: -22, reputation: 1, message: 'You buy clothes at the mall' },
        electronics: { money: -35, skill: 1, message: 'You buy electronics at the mall' },
        food_court: { money: -8, energy: 15, message: 'You eat at the food court' },
        gift_shop: { money: -14, message: 'You buy a gift' }
    },
    car_dealership: {
        showroom: { info: true, message: 'You browse the cars on the lot' },
        sales_office: { reputation: 1, message: 'You talk through options with a salesperson' },
        finance: { skill: 1, message: 'You go over financing terms' },
        test_drive: { energy: -10, skill: 1, message: 'You take a car for a test drive' }
    },
    downtown: {
        office_tower: { skill: 1, message: 'You look through a premium downtown office' },
        restaurant: { money: -28, energy: 20, message: 'You eat at a downtown restaurant' },
        meeting_space: { reputation: 2, message: 'You hold a business meeting downtown' },
        parking: { money: -4, message: 'You park in the downtown garage' }
    },
    venture_capital: {
        investment_desk: { money: -50, skill: 1, message: 'You review a seed-round opportunity' },
        pitch_room: { reputation: 1, skill: 1, message: 'You hear a startup pitch' },
        portfolio_room: { skill: 1, message: 'You go through the portfolio' },
        partner_office: { reputation: 2, message: 'You meet with a venture partner' },
        deal_room: { money: -25, skill: 1, reputation: 2, message: 'You work through a term sheet' }
    }
};

function resolveBespokeAction(system, locationId, featureId) {
    const spec = LOCATION_FEATURE_ACTIONS[locationId]?.[featureId];
    if (!spec) return null;
    if (typeof spec === 'function') return spec(system);
    return { ...spec };
}

export class LocationDetailSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.locationDetails = new Map();
        // locationId+action -> { day, slot }. Duplicate features that share an
        // action (coffee-shop tables) cannot all pay out in the same slot.
        this.usedActions = new Map();
        this.initializeLocations();
    }
    
    /**
     * Initialize all location details
     */
    initializeLocations() {
        // Apartment/Home
        this.locationDetails.set('home', {
            name: 'Your Apartment',
            description: 'A small apartment in the city',
            features: [
                { id: 'bed', name: 'Bed', description: 'Rest to restore energy', action: 'rest', icon: '/assets/icons/features/bed.svg' },
                { id: 'desk', name: 'Desk', description: 'Work on personal projects', action: 'work', icon: '/assets/icons/features/desk.svg' },
                { id: 'computer', name: 'Computer', description: 'Browse job listings, check email', action: 'computer', icon: '/assets/icons/features/computer.svg' },
                { id: 'kitchen', name: 'Kitchen', description: 'Cook meals to save money', action: 'cook', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'bathroom', name: 'Bathroom', description: 'Freshen up', action: 'bathroom', icon: '/assets/icons/features/bathroom.svg' },
                { id: 'window', name: 'Window', description: 'Look outside at the city', action: 'window', icon: '/assets/icons/features/window.svg' },
                { id: 'bookshelf', name: 'Bookshelf', description: 'Read to improve skills', action: 'read', icon: '/assets/icons/features/bookshelf.svg' },
                { id: 'closet', name: 'Closet', description: 'Change clothes', action: 'closet', icon: '/assets/icons/features/closet.svg' },
                { id: 'refrigerator', name: 'Refrigerator', description: 'Check food supplies', action: 'fridge', icon: '/assets/icons/features/refrigerator.svg' },
                { id: 'tv', name: 'TV', description: 'Watch news and entertainment', action: 'tv', icon: '/assets/icons/features/tv.svg' },
                { id: 'plant', name: 'House Plant', description: 'Water your plant', action: 'plant', icon: '/assets/icons/features/plant.svg' },
                { id: 'mailbox', name: 'Mailbox', description: 'Check mail', action: 'mail', icon: '/assets/icons/features/mailbox.svg' },
                { id: 'roommate_door', name: "Roommate's Door", description: 'Talk to your roommate', action: 'roommate', icon: '/assets/icons/features/roommate_door.svg' },
                { id: 'calendar', name: 'Calendar', description: 'Check your schedule', action: 'calendar', icon: '/assets/icons/features/calendar.svg' },
                { id: 'phone', name: 'Phone', description: 'Make calls', action: 'phone', icon: '/assets/icons/features/phone.svg' }
            ]
        });
        
        // Office
        this.locationDetails.set('office', {
            name: 'Your Office',
            description: 'Your workplace',
            features: [
                { id: 'workstation', name: 'Workstation', description: 'Your main work area', action: 'work', icon: '/assets/icons/features/workstation.svg' },
                { id: 'boss_office', name: "Boss's Office", description: 'Meet with your demanding boss', action: 'boss', icon: '/assets/icons/features/boss_office.svg' },
                { id: 'break_room', name: 'Break Room', description: 'Take a break, talk to coworkers', action: 'break', icon: '/assets/icons/features/break_room.svg' },
                { id: 'conference_room', name: 'Conference Room', description: 'Attend meetings', action: 'meeting', icon: '/assets/icons/features/conference_room.svg' },
                { id: 'printer', name: 'Printer', description: 'Print documents', action: 'print', icon: '/assets/icons/features/printer.svg' },
                { id: 'filing_cabinet', name: 'Filing Cabinet', description: 'Access company files', action: 'files', icon: '/assets/icons/features/bookshelf.png' },
                { id: 'whiteboard', name: 'Whiteboard', description: 'Plan projects', action: 'plan', icon: '/assets/icons/features/whiteboard.svg' },
                { id: 'coffee_machine', name: 'Coffee Machine', description: 'Get coffee for energy', action: 'coffee', icon: '/assets/icons/features/coffee_machine.svg' },
                { id: 'water_cooler', name: 'Water Cooler', description: 'Gossip with coworkers', action: 'gossip', icon: '/assets/icons/features/water_cooler.svg' },
                { id: 'elevator', name: 'Elevator', description: 'Move between floors', action: 'elevator', icon: '/assets/icons/features/elevator.svg' },
                { id: 'reception', name: 'Reception', description: 'Check in visitors', action: 'reception', icon: '/assets/icons/features/reception.svg' },
                { id: 'supply_closet', name: 'Supply Closet', description: 'Get office supplies', action: 'supplies', icon: '/assets/icons/features/supply_closet.svg' },
                { id: 'server_room', name: 'Server Room', description: 'Access company servers', action: 'servers', icon: '/assets/icons/features/server_room.svg' },
                { id: 'parking', name: 'Parking Lot', description: 'Your parking spot', action: 'parking', icon: '/assets/icons/features/parking.svg' },
                { id: 'security', name: 'Security Desk', description: 'Check in with security', action: 'security', icon: '/assets/icons/features/security.svg' }
            ]
        });
        
        // Coffee Shop
        this.locationDetails.set('coffee_shop', {
            name: 'Coffee Shop',
            description: 'Local coffee shop',
            features: [
                { id: 'counter', name: 'Counter', description: 'Order coffee and food', action: 'order', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'table_1', name: 'Table 1', description: 'Sit and work', action: 'work', icon: '/assets/icons/features/desk.svg' },
                { id: 'table_2', name: 'Table 2', description: 'Sit and work', action: 'work', icon: '/assets/icons/features/desk.svg' },
                { id: 'table_3', name: 'Table 3', description: 'Sit and work', action: 'work', icon: '/assets/icons/features/desk.svg' },
                { id: 'barista', name: 'Barista', description: 'Talk to the barista', action: 'talk', icon: '/assets/icons/features/barista.svg' },
                { id: 'wifi', name: 'WiFi', description: 'Connect to free WiFi', action: 'wifi', icon: '/assets/icons/features/wifi.svg' },
                { id: 'outlet', name: 'Power Outlet', description: 'Charge your devices', action: 'charge', icon: '/assets/icons/features/outlet.svg' },
                { id: 'bulletin', name: 'Bulletin Board', description: 'Check local postings', action: 'bulletin', icon: '/assets/icons/features/bulletin.svg' },
                { id: 'bathroom', name: 'Bathroom', description: 'Use restroom', action: 'bathroom', icon: '/assets/icons/features/bathroom.svg' },
                { id: 'pastry_case', name: 'Pastry Case', description: 'Browse pastries', action: 'pastry', icon: '/assets/icons/features/pastry.svg' },
                { id: 'newspaper', name: 'Newspaper Stand', description: 'Read local news', action: 'news', icon: '/assets/icons/features/newspaper.svg' },
                { id: 'trash', name: 'Trash Can', description: 'Dispose of trash', action: 'trash', icon: '/assets/icons/features/trash.svg' }
            ]
        });
        
        // University
        this.locationDetails.set('university', {
            name: 'University',
            description: 'Local university campus',
            features: [
                { id: 'library', name: 'Library', description: 'Study and research', action: 'study', icon: '/assets/icons/features/library.svg' },
                { id: 'classroom', name: 'Classroom', description: 'Attend classes', action: 'class', icon: '/assets/icons/features/classroom.svg' },
                { id: 'professor_office', name: "Professor's Office", description: 'Meet with professors', action: 'professor', icon: '/assets/icons/features/professor.svg' },
                { id: 'cafeteria', name: 'Cafeteria', description: 'Eat lunch', action: 'eat', icon: '/assets/icons/features/cafeteria.svg' },
                { id: 'lab', name: 'Computer Lab', description: 'Use lab computers', action: 'lab', icon: '/assets/icons/features/lab.svg' },
                { id: 'quad', name: 'Quad', description: 'Relax outdoors', action: 'relax', icon: '/assets/icons/features/quad.svg' },
                { id: 'bookstore', name: 'Bookstore', description: 'Buy textbooks', action: 'shop', icon: '/assets/icons/features/bookstore.svg' },
                { id: 'gym', name: 'Gym', description: 'Exercise', action: 'exercise', icon: '/assets/icons/features/gym.svg' },
                { id: 'student_center', name: 'Student Center', description: 'Meet other students', action: 'socialize', icon: '/assets/icons/features/student_center.svg' },
                { id: 'parking', name: 'Parking', description: 'Park your car', action: 'park', icon: '/assets/icons/features/parking.png' },
                { id: 'admin', name: 'Administration', description: 'Handle paperwork', action: 'admin', icon: '/assets/icons/features/admin.svg' },
                { id: 'auditorium', name: 'Auditorium', description: 'Attend lectures', action: 'lecture', icon: '/assets/icons/features/auditorium.svg' }
            ]
        });
        
        // Bank
        this.locationDetails.set('bank', {
            name: 'City Bank',
            description: 'Local bank branch',
            features: [
                { id: 'teller', name: 'Teller', description: 'Make transactions', action: 'teller', icon: '/assets/icons/features/teller.svg' },
                { id: 'atm', name: 'ATM', description: 'Withdraw cash', action: 'atm', icon: '/assets/icons/features/atm.svg' },
                { id: 'loan_officer', name: 'Loan Officer', description: 'Apply for loans', action: 'loan', icon: '/assets/icons/features/loan_officer.svg' },
                { id: 'safe_deposit', name: 'Safe Deposit Box', description: 'Access your box', action: 'deposit', icon: '/assets/icons/features/safe_deposit.svg' },
                { id: 'waiting_area', name: 'Waiting Area', description: 'Wait for service', action: 'wait', icon: '/assets/icons/features/waiting_area.svg' },
                { id: 'brochure_stand', name: 'Brochure Stand', description: 'Read about services', action: 'read', icon: '/assets/icons/features/brochure_stand.svg' },
                { id: 'security', name: 'Security Guard', description: 'Talk to security', action: 'security', icon: '/assets/icons/features/security.svg' },
                { id: 'manager', name: "Manager's Office", description: 'Meet with manager', action: 'manager', icon: '/assets/icons/features/manager.svg' }
            ]
        });
        
        // Library
        this.locationDetails.set('library', {
            name: 'Public Library',
            description: 'Quiet study space with books',
            features: [
                { id: 'bookshelf', name: 'Bookshelf', description: 'Browse books', action: 'read', icon: '/assets/icons/features/bookshelf.png' },
                { id: 'study_table', name: 'Study Table', description: 'Study quietly', action: 'study', icon: '/assets/icons/features/desk.svg' },
                { id: 'computer', name: 'Computer', description: 'Use library computers', action: 'computer', icon: '/assets/icons/features/computer.svg' },
                { id: 'librarian', name: 'Librarian Desk', description: 'Ask for help', action: 'talk', icon: '/assets/icons/features/librarian.svg' },
                { id: 'quiet_room', name: 'Quiet Room', description: 'Study in silence', action: 'study', icon: '/assets/icons/features/bookshelf.svg' },
                { id: 'periodicals', name: 'Periodicals', description: 'Read magazines', action: 'read', icon: '/assets/icons/features/bookshelf.svg' },
                { id: 'copy_machine', name: 'Copy Machine', description: 'Make copies', action: 'copy', icon: '/assets/icons/features/printer.svg' }
            ]
        });
        
        // Gym
        this.locationDetails.set('gym', {
            name: 'Fitness Center',
            description: 'Workout facility',
            features: [
                { id: 'weights', name: 'Weight Area', description: 'Lift weights', action: 'workout', icon: '/assets/icons/features/weights.svg' },
                { id: 'cardio', name: 'Cardio Machines', description: 'Run or bike', action: 'cardio', icon: '/assets/icons/features/cardio.svg' },
                { id: 'locker_room', name: 'Locker Room', description: 'Change clothes', action: 'locker', icon: '/assets/icons/features/locker_room.svg' },
                { id: 'water_fountain', name: 'Water Fountain', description: 'Stay hydrated', action: 'water', icon: '/assets/icons/features/water_fountain.svg' },
                { id: 'trainer', name: 'Personal Trainer', description: 'Get training advice', action: 'trainer', icon: '/assets/icons/features/trainer.svg' },
                { id: 'yoga_room', name: 'Yoga Room', description: 'Practice yoga', action: 'yoga', icon: '/assets/icons/features/yoga_room.svg' }
            ]
        });
        
        // Donut Shop
        this.locationDetails.set('donut_shop', {
            name: 'Donut Delights',
            description: 'Sweet treats shop',
            features: [
                { id: 'counter', name: 'Counter', description: 'Order donuts', action: 'order', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'display_case', name: 'Display Case', description: 'Browse donuts', action: 'browse', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'seating', name: 'Seating Area', description: 'Sit and enjoy', action: 'sit', icon: '/assets/icons/features/desk.svg' },
                { id: 'coffee', name: 'Coffee Station', description: 'Get coffee', action: 'coffee', icon: '/assets/icons/features/coffee_machine.svg' }
            ]
        });
        
        // Bagel Shop
        this.locationDetails.set('bagel_shop', {
            name: 'Bagel Bros',
            description: 'Fresh bagels and coffee',
            features: [
                { id: 'counter', name: 'Counter', description: 'Order bagels', action: 'order', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'toaster', name: 'Toaster', description: 'Toast your bagel', action: 'toast', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'seating', name: 'Seating Area', description: 'Eat here', action: 'eat', icon: '/assets/icons/features/desk.svg' },
                { id: 'coffee', name: 'Coffee', description: 'Get coffee', action: 'coffee', icon: '/assets/icons/features/coffee_machine.svg' }
            ]
        });
        
        // Flower Store
        this.locationDetails.set('flower_store', {
            name: 'Flower Shop',
            description: 'Flower and plant shop',
            features: [
                { id: 'counter', name: 'Counter', description: 'Buy flowers', action: 'buy', icon: '/assets/icons/features/kitchen.svg' },
                { id: 'display', name: 'Flower Display', description: 'Browse flowers', action: 'browse', icon: '/assets/icons/features/showroom.png' },
                { id: 'plants', name: 'Plant Section', description: 'Buy plants', action: 'buy', icon: '/assets/icons/features/plant.svg' },
                { id: 'vases', name: 'Vases', description: 'Buy vases', action: 'buy', icon: '/assets/icons/features/showroom.png' }
            ]
        });
        
        // Networking Bar
        this.locationDetails.set('networking_bar', {
            name: 'The Data Lounge',
            description: 'Upscale networking bar',
            features: [
                { id: 'bar', name: 'Bar', description: 'Order drinks', action: 'drink', icon: '/assets/icons/features/counter.png' },
                { id: 'booth', name: 'Booth', description: 'Private seating', action: 'sit', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'networking_area', name: 'Networking Area', description: 'Meet professionals', action: 'network', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'bartender', name: 'Bartender', description: 'Talk to bartender', action: 'talk', icon: '/assets/icons/features/barista.svg' }
            ]
        });
        
        // Stock Exchange
        this.locationDetails.set('stock_exchange', {
            name: 'Stock Exchange',
            description: 'Trading floor',
            features: [
                { id: 'trading_floor', name: 'Trading Floor', description: 'Watch trading', action: 'watch', icon: '/assets/icons/features/workstation.svg' },
                { id: 'terminal', name: 'Trading Terminal', description: 'Trade stocks', action: 'trade', icon: '/assets/icons/features/workstation.svg' },
                { id: 'analyst_desk', name: 'Analyst Desk', description: 'Get market analysis', action: 'analyze', icon: '/assets/icons/features/workstation.svg' },
                { id: 'meeting_room', name: 'Meeting Room', description: 'Private meetings', action: 'meet', icon: '/assets/icons/features/conference_room.svg' }
            ]
        });
        
        // City Hall
        this.locationDetails.set('city_hall', {
            name: 'City Hall',
            description: 'Government building',
            features: [
                { id: 'reception', name: 'Reception', description: 'Check in', action: 'checkin', icon: '/assets/icons/features/reception.svg' },
                { id: 'license_office', name: 'License Office', description: 'Get licenses', action: 'license', icon: '/assets/icons/features/workstation.svg' },
                { id: 'waiting_room', name: 'Waiting Room', description: 'Wait for service', action: 'wait', icon: '/assets/icons/features/desk.svg' },
                { id: 'records', name: 'Records Office', description: 'Access records', action: 'records', icon: '/assets/icons/features/bookshelf.svg' }
            ]
        });
        
        // Mall
        this.locationDetails.set('mall', {
            name: 'Shopping Mall',
            description: 'Large shopping center',
            features: [
                { id: 'clothing_store', name: 'Clothing Store', description: 'Buy clothes', action: 'shop', icon: '/assets/icons/features/showroom.png' },
                { id: 'electronics', name: 'Electronics Store', description: 'Buy electronics', action: 'shop', icon: '/assets/icons/features/showroom.png' },
                { id: 'food_court', name: 'Food Court', description: 'Eat food', action: 'eat', icon: '/assets/icons/features/counter.png' },
                { id: 'gift_shop', name: 'Gift Shop', description: 'Buy gifts', action: 'shop', icon: '/assets/icons/features/showroom.png' }
            ]
        });
        
        // Car Dealership
        this.locationDetails.set('car_dealership', {
            name: 'Auto World',
            description: 'Car dealership',
            features: [
                { id: 'showroom', name: 'Showroom', description: 'Browse cars', action: 'browse', icon: '/assets/icons/features/showroom.png' },
                { id: 'sales_office', name: 'Sales Office', description: 'Talk to salesperson', action: 'talk', icon: '/assets/icons/features/showroom.png' },
                { id: 'finance', name: 'Finance Office', description: 'Discuss financing', action: 'finance', icon: '/assets/icons/ui/money.png' },
                { id: 'test_drive', name: 'Test Drive Area', description: 'Test drive cars', action: 'test', icon: '/assets/icons/vehicles/used_car.png' }
            ]
        });
        
        // Downtown
        this.locationDetails.set('downtown', {
            name: 'Downtown District',
            description: 'Business district',
            features: [
                { id: 'office_tower', name: 'Office Tower', description: 'Premium offices', action: 'office', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'restaurant', name: 'Restaurant', description: 'Fine dining', action: 'eat', icon: '/assets/icons/features/counter.png' },
                { id: 'meeting_space', name: 'Meeting Space', description: 'Business meetings', action: 'meet', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'parking', name: 'Parking Garage', description: 'Park your car', action: 'park', icon: '/assets/icons/features/parking.png' }
            ]
        });
        
        // Tech Hub
        this.locationDetails.set('tech_hub', {
            name: 'Innovation Hub',
            description: 'Startup accelerator',
            features: [
                { id: 'coworking', name: 'Co-working Space', description: 'Work space', action: 'work', icon: '/assets/icons/items/computer.png' },
                { id: 'pitch_room', name: 'Pitch Room', description: 'Pitch to investors', action: 'pitch', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'networking', name: 'Networking Lounge', description: 'Meet founders', action: 'network', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'mentor_office', name: "Mentor's Office", description: 'Meet with mentors', action: 'mentor', icon: '/assets/icons/features/analyst_desk.png' }
            ]
        });
        
        // Luxury District
        this.locationDetails.set('luxury_district', {
            name: 'Platinum Heights',
            description: 'Elite district',
            features: [
                { id: 'luxury_office', name: 'Luxury Office', description: 'Premium workspace', action: 'work', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'gala_hall', name: 'Gala Hall', description: 'Exclusive events', action: 'event', icon: '/assets/icons/features/showroom.png' },
                { id: 'private_club', name: 'Private Club', description: 'VIP access', action: 'club', icon: '/assets/icons/features/showroom.png' },
                { id: 'yacht_club', name: 'Yacht Club', description: 'Exclusive networking', action: 'network', icon: '/assets/icons/features/showroom.png' }
            ]
        });
        
        // Real Estate
        this.locationDetails.set('real_estate', {
            name: 'Property Investments',
            description: 'Real estate office',
            features: [
                { id: 'listing_desk', name: 'Listing Desk', description: 'Browse properties', action: 'browse', icon: '/assets/icons/features/showroom.png' },
                { id: 'agent_office', name: "Agent's Office", description: 'Meet with agent', action: 'talk', icon: '/assets/icons/features/showroom.png' },
                { id: 'viewing_room', name: 'Viewing Room', description: 'View property photos', action: 'view', icon: '/assets/icons/features/showroom.png' },
                { id: 'finance_desk', name: 'Finance Desk', description: 'Discuss financing', action: 'finance', icon: '/assets/icons/ui/money.png' }
            ]
        });

        // End-game locations
        // Executive Tower
        this.locationDetails.set('executive_tower', {
            name: 'Executive Tower',
            description: 'The pinnacle of corporate power',
            features: [
                { id: 'penthouse_office', name: 'Penthouse Office', description: 'Your corner office at the top', action: 'work', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'boardroom', name: 'Boardroom', description: 'Make major decisions', action: 'meeting', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'executive_lounge', name: 'Executive Lounge', description: 'Network with other executives', action: 'network', icon: '/assets/icons/features/showroom.png' },
                { id: 'helicopter_pad', name: 'Helicopter Pad', description: 'Quick travel anywhere', action: 'travel', icon: '/assets/icons/features/parking.png' },
                { id: 'private_elevator', name: 'Private Elevator', description: 'Direct access to your office', action: 'elevator', icon: '/assets/icons/features/elevator.svg' }
            ]
        });

        // Private Club
        this.locationDetails.set('private_club', {
            name: 'The Platinum Club',
            description: 'Exclusive members-only club',
            features: [
                { id: 'members_lounge', name: "Member's Lounge", description: 'Relax with other elites', action: 'relax', icon: '/assets/icons/features/showroom.png' },
                { id: 'fine_dining', name: 'Fine Dining', description: 'Exquisite cuisine', action: 'eat', icon: '/assets/icons/features/counter.png' },
                { id: 'wine_cellar', name: 'Wine Cellar', description: 'Rare vintages', action: 'drink', icon: '/assets/icons/features/counter.png' },
                { id: 'private_room', name: 'Private Room', description: 'Exclusive meetings', action: 'meet', icon: '/assets/icons/features/showroom.png' },
                { id: 'concierge', name: 'Concierge', description: 'Personal assistance', action: 'talk', icon: '/assets/icons/features/reception.svg' }
            ]
        });

        // Research Center
        this.locationDetails.set('research_center', {
            name: 'Advanced Research Center',
            description: 'Cutting-edge data science research facility',
            features: [
                { id: 'ai_lab', name: 'AI Laboratory', description: 'Work on breakthrough AI', action: 'research', icon: '/assets/icons/items/computer.png' },
                { id: 'quantum_computer', name: 'Quantum Computer', description: 'Access quantum computing', action: 'compute', icon: '/assets/icons/items/computer.png' },
                { id: 'data_vault', name: 'Data Vault', description: 'Secure data storage', action: 'access', icon: '/assets/icons/ui/lock.png' },
                { id: 'conference_hall', name: 'Conference Hall', description: 'Present your research', action: 'present', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'library', name: 'Research Library', description: 'Access academic papers', action: 'read', icon: '/assets/icons/features/bookshelf.png' }
            ]
        });

        // Venture Capital
        this.locationDetails.set('venture_capital', {
            name: 'Venture Capital Firm',
            description: 'Invest in the next big thing',
            features: [
                { id: 'investment_desk', name: 'Investment Desk', description: 'Review investment opportunities', action: 'invest', icon: '/assets/icons/features/finance_desk.png' },
                { id: 'pitch_room', name: 'Pitch Room', description: 'Hear startup pitches', action: 'pitch', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'portfolio_room', name: 'Portfolio Room', description: 'Manage your investments', action: 'manage', icon: '/assets/icons/features/finance_desk.png' },
                { id: 'partner_office', name: "Partner's Office", description: 'Meet with partners', action: 'meet', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'deal_room', name: 'Deal Room', description: 'Close major deals', action: 'deal', icon: '/assets/icons/ui/money.png' }
            ]
        });

        // Mansion District
        this.locationDetails.set('mansion_district', {
            name: 'Mansion District',
            description: 'Where the ultra-wealthy live',
            features: [
                { id: 'your_mansion', name: 'Your Mansion', description: 'Your luxurious home', action: 'rest', icon: '/assets/icons/locations/home.png' },
                { id: 'private_garden', name: 'Private Garden', description: 'Relax in your garden', action: 'relax', icon: '/assets/icons/features/plant.svg' },
                { id: 'wine_cellar', name: 'Wine Cellar', description: 'Your collection', action: 'drink', icon: '/assets/icons/features/counter.png' },
                { id: 'home_office', name: 'Home Office', description: 'Work from home', action: 'work', icon: '/assets/icons/features/analyst_desk.png' },
                { id: 'garage', name: 'Garage', description: 'Your luxury vehicles', action: 'view', icon: '/assets/icons/features/parking.png' }
            ]
        });
    }
    
    /**
     * Get details for a location
     */
    getLocationDetails(locationId) {
        return this.locationDetails.get(locationId) || null;
    }
    
    /**
     * Get all features for a location
     */
    getLocationFeatures(locationId) {
        const details = this.getLocationDetails(locationId);
        return details ? details.features : [];
    }
    
    /**
     * Interact with a location feature
     */
    interactWithFeature(locationId, featureId) {
        const features = this.getLocationFeatures(locationId);
        if (features.length === 0) return null;

        const feature = features.find(f => f.id === featureId);
        if (!feature) return null;
        
        return {
            feature: feature,
            action: feature.action,
            result: this.executeAction(feature.action, locationId, featureId)
        };
    }

    /**
     * Player resources for a gate. An explicit argument wins over gameState
     * so a caller can pass money, energy, and time-of-day in.
     */
    _resources(override) {
        const gs = this.gameState || {};
        const src = override && typeof override === 'object' ? override : {};
        const tm = src.timeManager || gs.timeManager || null;
        const moneyRaw = src.money !== undefined ? src.money : gs.money;
        const energyRaw = src.energy !== undefined ? src.energy
            : (tm && tm.energy !== undefined ? tm.energy : gs.energy);
        const dayRaw = src.day !== undefined ? src.day
            : (src.totalDays !== undefined ? src.totalDays
                : (tm && tm.totalDays !== undefined ? tm.totalDays : gs.day));
        let slotRaw = null;
        if (src.timeOfDay !== undefined) slotRaw = src.timeOfDay;
        else if (src.timeSlot !== undefined) slotRaw = src.timeSlot;
        else if (tm && tm.timeSlot !== undefined) slotRaw = tm.timeSlot;
        else if (gs.timeSlot !== undefined) slotRaw = gs.timeSlot;
        else if (tm && typeof tm.getTimeOfDay === 'function') slotRaw = tm.getTimeOfDay();
        const money = finiteNumber(moneyRaw);
        return {
            money: money === null ? 0 : money,
            energy: finiteNumber(energyRaw),
            day: finiteNumber(dayRaw) === null ? 0 : finiteNumber(dayRaw),
            timeSlot: slotIndex(slotRaw),
            timeManager: tm
        };
    }

    _feature(locationId, featureId) {
        return this.getLocationFeatures(locationId).find(f => f.id === featureId) || null;
    }

    _cost(action, feature, locationId, effect) {
        const base = ACTION_COSTS[action] || DEFAULT_COST;
        // Scale the effect the same way the payout is scaled, so the gate checks what is actually debited.
        const scaled = LocationDetailSystem.scaleRewardForLocation({ money: effect?.money, energy: effect?.energy }, locationId);
        const energyDrain = typeof scaled.energy === 'number' && scaled.energy < 0 ? -scaled.energy : 0;
        return {
            timeSlots: slotsAtLeastOne(feature?.timeSlots ?? feature?.time, base.timeSlots),
            energyCost: Math.max(energyCostOf(feature?.energyCost, base.energyCost), energyDrain),
            money: moneyDebit(feature, scaled.money)
        };
    }

    _useKey(locationId, action) {
        return String(locationId) + '\0' + String(action);
    }

    _reject(message) {
        return { success: false, blocked: true, message, timeSlots: 0 };
    }

    /**
     * Enough time left today. Slot math matches TimeManager.getRemainingSlots.
     */
    _timeOk(slots, resources) {
        if (resources.timeSlot !== null) {
            const remaining = Math.max(0, SLOTS_PER_DAY - resources.timeSlot);
            if (slots <= SLOTS_PER_DAY && remaining < slots) {
                return { ok: false, reason: 'Not enough time today' };
            }
            return { ok: true };
        }
        const check = resources.timeManager?.canPerformAction?.(slots, 0);
        if (check && check.can === false) {
            return { ok: false, reason: check.reason || 'Not enough time today' };
        }
        return { ok: true };
    }

    _effectResult(featureId, cost, locationId, effect) {
        // Numeric payouts scale with the location tier (#2441). Money was scaled in _cost.
        const payout = LocationDetailSystem.scaleRewardForLocation({
            energy: effect?.energy,
            skill: effect?.skill,
            relationship: effect?.relationship,
            reputation: effect?.reputation
        }, locationId);
        const result = {
            success: true,
            timeSlots: cost.timeSlots,
            message: effect?.message || ('You interact with ' + featureId)
        };
        if (cost.money) result.money = cost.money;
        if (payout.energy) result.energy = payout.energy;
        else if (cost.energyCost) result.energy = -cost.energyCost;
        if (payout.skill) result.skill = payout.skill;
        if (effect?.info) result.info = true;
        if (payout.relationship) result.relationship = payout.relationship;
        if (payout.reputation) result.reputation = payout.reputation;
        if (effect?.meeting) result.meeting = true;
        if (effect?.openScreen) result.openScreen = effect.openScreen;
        if (effect?.licenseId) result.licenseId = effect.licenseId;
        return result;
    }
    
    /**
     * Execute feature action. Rewards are withheld when money, energy, or
     * the rest of the day cannot cover the cost. Every case spends at least
     * one time slot. The same action at the same location does not pay out
     * again until time advances. Payouts scale with the location's prestige
     * tier (#2441); costs do too, so the gate checks the amount actually paid.
     * @param {string} action
     * @param {string} locationId
     * @param {string} featureId
     * @param {{money?: number, energy?: number, timeOfDay?: number|string, timeSlot?: number, day?: number, totalDays?: number, timeManager?: object}} [resources]
     */
    executeAction(action, locationId, featureId, resources) {
        if (action === 'roommate') {
            // Door copy is "Talk to your roommate"; talk() is what moves relationship.
            // RoommateSystem applies its own effects and returns absolute values,
            // so this path skips the gate and tier scaling.
            const talked = this.gameState?.roommateSystem?.interact?.('talk');
            return talked ?? { message: 'Your roommate is not around' };
        }
        if ((action === 'gossip' || action === 'socialize') && !relationshipFeature(this.gameState, 'social')) {
            return { message: 'Social interactions are turned off in gameplay settings.' };
        }
        const feature = this._feature(locationId, featureId);
        // Bespoke feature results (#2064) are gated like the generic verbs.
        const bespoke = resolveBespokeAction(this, locationId, featureId);
        const effect = bespoke || ACTION_EFFECTS[action] || null;
        const cost = this._cost(action, feature, locationId, effect);
        const player = this._resources(resources);
        // Bespoke features key on the feature, so two rooms with the same verb do not block each other.
        const key = this._useKey(locationId, bespoke ? 'feature:' + featureId : action);
        const prev = this.usedActions.get(key);
        if (prev && prev.day === player.day && prev.slot === player.timeSlot) {
            return this._reject('You already did that. Time has to pass first.');
        }
        if (cost.money < 0 && player.money < -cost.money) {
            return this._reject(`You need $${-cost.money} for that.`);
        }
        if (cost.energyCost > 0 && (player.energy === null || player.energy < cost.energyCost)) {
            return this._reject('Not enough energy');
        }
        const time = this._timeOk(cost.timeSlots, player);
        if (!time.ok) return this._reject(time.reason);
        this.usedActions.set(key, { day: player.day, slot: player.timeSlot });
        return this._effectResult(featureId, cost, locationId, effect);
    }

    /**
     * Prestige tier for feature rewards. Tier 1 is the starter payout.
     * Unknown ids stay tier 1 so a missing location cannot inflate rewards.
     */
    static LOCATION_TIERS = {
        home: 1,
        coffee_shop: 1,
        library: 1,
        gym: 1,
        donut_shop: 1,
        bagel_shop: 1,
        flower_store: 1,
        office: 2,
        university: 2,
        mall: 2,
        city_hall: 2,
        networking_bar: 2,
        bank: 2,
        stock_exchange: 2,
        car_dealership: 2,
        downtown: 2,
        tech_hub: 2,
        real_estate: 3,
        luxury_district: 3,
        executive_tower: 3,
        private_club: 3,
        research_center: 3,
        venture_capital: 3,
        mansion_district: 3
    };

    static locationTier(locationId) {
        const tier = LocationDetailSystem.LOCATION_TIERS[locationId];
        return Number.isInteger(tier) && tier > 0 ? tier : 1;
    }

    /**
     * Multiply numeric reward fields by the location tier. Booleans and
     * the message stay as written. Tier 1 returns the same object.
     */
    static scaleRewardForLocation(reward, locationId) {
        const tier = LocationDetailSystem.locationTier(locationId);
        if (tier === 1) return reward;
        const scaled = {};
        for (const [key, value] of Object.entries(reward)) {
            scaled[key] = typeof value === 'number' ? value * tier : value;
        }
        return scaled;
    }
}

