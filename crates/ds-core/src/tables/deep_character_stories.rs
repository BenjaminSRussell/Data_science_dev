//! Table from `src/js/game/dialogue/DeepCharacterStories.js` (data tier): the hand-written
//! character stories (`CHARACTER_STORIES`): personal story, relationship-gated story
//! reveals, and Emma's four romance phases.
//!
//! GENERATED from the JS literal by a Python script (strings copied byte for byte);
//! test/parity/DeepCharacterStories.table.parity.test.js checks it against the original.
//! The merge of `STORYLINE_CHARACTER_STORIES` and the lookup functions stay in JS.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// `personalStory`, fields in the JS key order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PersonalStory {
    pub background: &'static str,
    pub motivation: &'static str,
    pub secret: &'static str,
    pub dream: &'static str,
    pub fear: &'static str,
    pub relationship: &'static str,
    pub turning_point: &'static str,
    pub philosophy: &'static str,
}

/// One entry of `storyReveals`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reveal {
    pub relationship_level: u32,
    pub topic: &'static str,
    pub dialogue: &'static str,
}

/// A phase `trigger`: `{ relationship }` or `{ relationship, flag }`.
#[derive(Serialize)]
pub struct Trigger {
    pub relationship: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub flag: Option<&'static str>,
}

/// Option `effects`. Rows carry different subsets of keys; every row's keys appear in
/// this field order (any of intelligence/ethics/reputation/xp+xpAmount, then relationship).
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Effects {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub intelligence: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ethics: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reputation: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub xp: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub xp_amount: Option<u32>,
    pub relationship: u32,
}

/// One choice inside a phase.
#[derive(Serialize)]
pub struct PhaseOption {
    pub text: &'static str,
    pub flag: &'static str,
    pub response: &'static str,
    pub effects: Effects,
}

/// One romance phase (only `emma_bloom` has `phases`).
#[derive(Serialize)]
pub struct Phase {
    pub id: &'static str,
    pub title: &'static str,
    pub trigger: Trigger,
    pub dialogue: &'static str,
    pub options: &'static [PhaseOption],
}

/// One character's entry. `phases` is left out where the JS has no such key.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Story {
    pub personal_story: PersonalStory,
    pub story_reveals: &'static [Reveal],
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phases: Option<&'static [Phase]>,
}

/// Serializes `(npc id, story)` pairs as one plain JS object, keys in table order.
pub struct StoryTable(pub &'static [(&'static str, Story)]);

impl Serialize for StoryTable {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        use serde::ser::SerializeMap;
        let mut m = s.serialize_map(Some(self.0.len()))?;
        for (k, v) in self.0 {
            m.serialize_entry(k, v)?;
        }
        m.end()
    }
}

/// `CHARACTER_STORIES` before the storyline merge, in the JS key order.
pub static CHARACTER_STORIES: StoryTable = StoryTable(&[
    (
        "professor_higgins",
        Story {
            personal_story: PersonalStory {
                background: "Grew up in a small farming town, first in his family to attend college. Worked three jobs to pay for his education. Lost his father to cancer when he was 20, which inspired him to use data science for medical research.",
                motivation: "Wants to ensure no student struggles like he did. Believes education should be accessible to everyone.",
                secret: "He's secretly working on a cancer detection algorithm in his spare time, named after his father. Hasn't published it yet because he's afraid it won't be good enough.",
                dream: "To create a scholarship fund for first-generation college students in data science.",
                fear: "That his research won't make a real difference, that he's wasting his time.",
                relationship: "Married for 30 years to his college sweetheart. They met in a statistics class. Has two grown children, both in tech.",
                turning_point: "When his first student got a job at Google, he cried. That's when he knew he was making a difference.",
                philosophy: "Data science isn't about numbers - it's about people. Every dataset tells a human story.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "You know, I didn't always have it easy. I grew up on a farm, and my family didn't have much. But I was determined to learn, to understand how the world works through data.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "father",
                    dialogue: "My father passed away when I was young. Cancer. That's... that's part of why I do what I do. I want to help find answers, even if I can't save everyone.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret_project",
                    dialogue: "I've been working on something in my spare time. A cancer detection algorithm. I named it after my father. It's not ready yet, but... maybe someday it could help someone.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "dream",
                    dialogue: "I want to start a scholarship fund. For students like I was - first in their family to go to college. Education shouldn't be a privilege, it should be a right.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "philosophy",
                    dialogue: "After all these years, I've learned one thing: data science isn't about the numbers. It's about the people behind the numbers. Every dataset is a story waiting to be told.",
                },
            ],
            phases: None,
        },
    ),
    (
        "sarah_martinez",
        Story {
            personal_story: PersonalStory {
                background: "Started as a barista, taught herself Python at night. Worked her way up from data entry to senior analyst. Single mother of two, works 60-hour weeks to provide for her kids.",
                motivation: "Wants to prove that anyone can succeed with hard work. Determined to give her children opportunities she never had.",
                secret: "She's been offered a C-suite position at a startup, but turned it down because it would mean less time with her kids. She struggles with this decision daily.",
                dream: "To start her own consulting firm, work flexible hours, and be present for her children's milestones.",
                fear: "That she's not doing enough, that she's failing as both a mother and a professional.",
                relationship: "Divorced, co-parents with her ex. Her kids are 8 and 12. They're her whole world.",
                turning_point: "When her daughter said 'Mommy, you're so smart' after seeing her present at a conference. That moment changed everything.",
                philosophy: "Balance is a myth. You make choices, and you live with them. But you can still be great at what you do.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I didn't go to an Ivy League school. I started as a barista, taught myself to code at night. But here I am. Hard work beats pedigree every time.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "kids",
                    dialogue: "My kids are my motivation. Everything I do, I do for them. I want them to see that their mom can be successful, that they can be anything.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "struggle",
                    dialogue: "It's hard, you know? Balancing work and being a mom. Sometimes I feel like I'm failing at both. But I keep going, because I have to.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "secret",
                    dialogue: "I was offered a C-suite position. More money, more prestige. But it would mean less time with my kids. I said no. Sometimes the right choice is the hardest one.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "Someday, I want to start my own firm. Work on my own terms, be there for my kids. But for now, I'm building the foundation. One day at a time.",
                },
            ],
            phases: None,
        },
    ),
    (
        "mike_johnson",
        Story {
            personal_story: PersonalStory {
                background: "Former athlete, injured his knee in college. Had to pivot from sports to business. Uses his competitive drive in marketing. Known for his networking skills.",
                motivation: "Wants to prove that you can reinvent yourself. Believes in the power of connections and relationships.",
                secret: "He's actually an introvert who forces himself to network. It exhausts him, but he knows it's necessary for success.",
                dream: "To retire early and write a book about networking for introverts.",
                fear: "That people will discover he's not as confident as he appears, that he's just faking it.",
                relationship: "Married, two kids. His wife is his anchor. She's the only person who sees the real him.",
                turning_point: "When he realized that networking isn't about being the loudest person in the room - it's about listening and making genuine connections.",
                philosophy: "Everyone has a story. If you listen, you'll learn something valuable. And they'll remember you for it.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I used to be an athlete. College football. Then I blew out my knee. Had to find a new path. Marketing seemed like a good fit - still competitive, just different rules.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "networking",
                    dialogue: "People think I'm a natural networker. Truth is, I'm actually pretty introverted. But I learned that networking isn't about being loud - it's about listening.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "These events? They drain me. But I go because I have to. Because connections matter. But when I get home, I need quiet. My wife understands. She's my anchor.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "philosophy",
                    dialogue: "I've learned that everyone has something valuable to share. If you listen instead of talking, you'll learn more. And people remember those who listen.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "Someday, I want to write a book. 'Networking for Introverts.' Because you don't have to be the loudest person in the room to make connections. You just have to be genuine.",
                },
            ],
            phases: None,
        },
    ),
    (
        "lisa_wong",
        Story {
            personal_story: PersonalStory {
                background: "Dropped out of college to start her first company at 19. Failed twice before succeeding. Now runs a successful AI startup. Known for her intensity and drive.",
                motivation: "Wants to prove that failure is just data. Each failure taught her something valuable. Now she's unstoppable.",
                secret: "She still talks to her first failed startup's co-founder. They're best friends. That failure brought them closer than success ever could.",
                dream: "To build a company that changes the world, not just makes money. Wants to use AI for social good.",
                fear: "That she'll fail again, that this success is temporary, that she'll lose everything.",
                relationship: "Single, by choice. Says relationships are a distraction. But secretly, she's lonely. Her work is her life.",
                turning_point: "When her third startup got its first million in funding. She didn't celebrate - she just worked harder. That's when she knew she was different.",
                philosophy: "Failure isn't the opposite of success - it's part of success. Every failure is data. Learn from it, iterate, improve.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I dropped out of college at 19. Started my first company. Failed. Started another. Failed again. But I learned. And now? Now I'm here. Failure is just data.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "intensity",
                    dialogue: "People say I'm intense. They're right. But intensity gets results. I don't have time for half-measures. Either you're all in, or you're out.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "My first startup's co-founder? We're still friends. Best friends, actually. That failure... it taught us more than success ever could. We learned who we really are.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "fear",
                    dialogue: "I'm terrified of failing again. Every day, I wake up wondering if this is the day it all falls apart. But that fear? It drives me. It makes me better.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "I don't just want to make money. I want to change the world. Use AI for good. Help people. That's the real goal. The money? That's just a byproduct.",
                },
            ],
            phases: None,
        },
    ),
    (
        "emma_bloom",
        Story {
            personal_story: PersonalStory {
                background: "Quiet librarian who loves books and data. Has a master's in library science and a passion for information architecture. Spends her free time reading research papers.",
                motivation: "Believes that knowledge should be accessible to everyone. Sees herself as a bridge between information and people.",
                secret: "She's actually published three research papers under a pseudonym. She's too shy to claim them publicly, but she's proud of her work.",
                dream: "To digitize rare historical documents and make them searchable using AI. Wants to preserve history for future generations.",
                fear: "That she's wasting her potential, that she should be doing more, that she's too quiet to make a real impact.",
                relationship: "Single, lives alone with her cat. Has a few close friends, but prefers books to people most of the time.",
                turning_point: "When a student thanked her for helping them find the perfect research paper. That moment made her realize her work matters.",
                philosophy: "Information is power, but only if it's accessible. My job is to make sure everyone can find what they need.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I've always loved books. Information. Knowledge. There's something beautiful about organizing information, making it accessible. That's why I became a librarian.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "quiet",
                    dialogue: "I know I'm quiet. People think that means I'm not doing anything important. But silence doesn't mean absence. I'm here, I'm working, I'm helping.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "I've published research papers. Three of them. Under a pseudonym. I'm too shy to claim them publicly, but... I'm proud of the work. It matters to me.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "dream",
                    dialogue: "I want to digitize historical documents. Make them searchable with AI. Preserve history for future generations. That's my real dream. Not just organizing books, but preserving knowledge.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "philosophy",
                    dialogue: "Information is power, but only if people can access it. My job isn't just to organize books - it's to be a bridge. Between information and people. Between the past and the future.",
                },
            ],
            phases: Some(&[
                Phase {
                    id: "phase_1",
                    title: "The Intellectual Connection",
                    trigger: Trigger {
                        relationship: 25,
                        flag: None,
                    },
                    dialogue: "I... I have something to show you. These are some papers I've been reading. I don't usually share them.",
                    options: &[
                        PhaseOption {
                            text: "I'd love to read your research papers properly.",
                            flag: "emma_support_academic",
                            response: "You... you would? Most people find the bibliography sections boring. I'll bring some for you next time.",
                            effects: Effects {
                                intelligence: Some(5),
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 5,
                            },
                        },
                        PhaseOption {
                            text: "You have so much to offer, Emma. You shouldn't stay hidden.",
                            flag: "emma_support_social",
                            response: "I feel safe here, surrounded by history. But maybe... maybe a little change wouldn't hurt.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 10,
                            },
                        },
                        PhaseOption {
                            text: "This library is a treasure trove. We could modernize it.",
                            flag: "emma_support_library",
                            response: "I've always thought so. Information shouldn't be static. It should be alive.",
                            effects: Effects {
                                intelligence: None,
                                ethics: Some(5),
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 5,
                            },
                        },
                    ],
                },
                Phase {
                    id: "phase_2",
                    title: "The Secret Revealed",
                    trigger: Trigger {
                        relationship: 40,
                        flag: Some("phase_1_complete"),
                    },
                    dialogue: "I have to make a choice. A journal wants to interview 'E.B.' about my latest paper. They don't know it's me.",
                    options: &[
                        PhaseOption {
                            text: "Your research is vital. Keep publishing anonymously.",
                            flag: "emma_choice_pseudonym",
                            response: "You're right. The work is what matters, not the fame. Thank you for understanding.",
                            effects: Effects {
                                intelligence: None,
                                ethics: Some(5),
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 10,
                            },
                        },
                        PhaseOption {
                            text: "It's time the world knew who 'E.B.' really is.",
                            flag: "emma_choice_public",
                            response: "It's terrifying... but maybe you're right. Maybe it's time to step into the light.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: Some(10),
                                xp: None,
                                xp_amount: None,
                                relationship: 5,
                            },
                        },
                        PhaseOption {
                            text: "Let's work together. My data science, your history.",
                            flag: "emma_choice_collab",
                            response: "A collaboration? That... that sounds wonderful. We could do so much together.",
                            effects: Effects {
                                intelligence: Some(5),
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 15,
                            },
                        },
                    ],
                },
                Phase {
                    id: "phase_3",
                    title: "The Digitization Project",
                    trigger: Trigger {
                        relationship: 60,
                        flag: Some("phase_2_complete"),
                    },
                    dialogue: "The project has been approved! We're starting the digitization. But I need your advice on the priority.",
                    options: &[
                        PhaseOption {
                            text: "Focus on speed and efficiency. Get it done fast.",
                            flag: "emma_project_efficiency",
                            response: "Efficiency... yes. We have so much to get through. Scaling it up is the logical choice.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: None,
                                xp: Some("analytics"),
                                xp_amount: Some(5),
                                relationship: 5,
                            },
                        },
                        PhaseOption {
                            text: "Preserve the notes and human touches. The context.",
                            flag: "emma_project_human",
                            response: "I was hoping you'd say that. The margin notes are where the real stories are.",
                            effects: Effects {
                                intelligence: None,
                                ethics: Some(5),
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 10,
                            },
                        },
                        PhaseOption {
                            text: "Make it free and accessible to everyone.",
                            flag: "emma_project_access",
                            response: "Yes! Universal access. That's the whole point of a library, isn't it?",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: Some(10),
                                xp: None,
                                xp_amount: None,
                                relationship: 5,
                            },
                        },
                    ],
                },
                Phase {
                    id: "phase_4",
                    title: "The Final Choice",
                    trigger: Trigger {
                        relationship: 80,
                        flag: Some("phase_3_complete"),
                    },
                    dialogue: "It's done. The project is a success. And... I've been offered a position at the University. Or I could stay.",
                    options: &[
                        PhaseOption {
                            text: "Take the University job. You're a professor at heart.",
                            flag: "emma_final_professor",
                            response: "Professor Bloom... it has a nice ring to it. I think I will. Thank you for pushing me.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 10,
                            },
                        },
                        PhaseOption {
                            text: "Stay here. Make this library the city's info hub.",
                            flag: "emma_final_librarian",
                            response: "You're right. My heart is here. We can transform this place into something amazing.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 10,
                            },
                        },
                        PhaseOption {
                            text: "Whatever you do, I want to be by your side.",
                            flag: "emma_final_partner",
                            response: "That's all I wanted to hear. Past, future... it doesn't matter as long as we're together.",
                            effects: Effects {
                                intelligence: None,
                                ethics: None,
                                reputation: None,
                                xp: None,
                                xp_amount: None,
                                relationship: 20,
                            },
                        },
                    ],
                },
            ]),
        },
    ),
    (
        "alex_rivera",
        Story {
            personal_story: PersonalStory {
                background: "Former hacker turned security consultant. Got caught hacking as a teenager, but instead of jail, a judge gave him community service at a tech company. Changed his life.",
                motivation: "Wants to prove that people can change, that mistakes don't define you. Uses his skills for good now.",
                secret: "He still hacks, but legally. Does bug bounties and security audits. The thrill never left, but now he channels it productively.",
                dream: "To start a program that teaches at-risk youth to code and hack ethically. Wants to give others the second chance he got.",
                fear: "That people will always see him as a criminal, that his past will follow him forever, that he'll never fully escape it.",
                relationship: "Married to a cybersecurity lawyer. She understands his past and supports his mission. They're a perfect match.",
                turning_point: "When he prevented a major data breach at his first job. That's when he realized he could use his skills for good, not just for himself.",
                philosophy: "Your past doesn't define you, but it shapes you. Use what you've learned to help others. That's how you truly change.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I used to hack. Got caught when I was 17. But instead of jail, a judge gave me community service at a tech company. Changed my whole life. Sometimes second chances are everything.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "change",
                    dialogue: "People think you can't change. That once a hacker, always a hacker. But I did. I use my skills for good now. I help companies secure their systems. I protect people.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "I still hack. Legally, of course. Bug bounties, security audits. The thrill never left. But now I channel it productively. I use it to help, not hurt.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "fear",
                    dialogue: "I'm always afraid people will see me as a criminal. That my past will follow me. But I can't let that stop me. I have to prove that people can change.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "I want to start a program. Teach at-risk youth to code, to hack ethically. Give them the second chance I got. Show them they can use their skills for good. That's my mission.",
                },
            ],
            phases: None,
        },
    ),
    (
        "david_chen",
        Story {
            personal_story: PersonalStory {
                background: "Immigrant who came to the country with $50 in his pocket. Built a tech company from scratch, sold it for millions. Now invests in others' dreams.",
                motivation: "Wants to give others the opportunities he didn't have. Believes in paying it forward.",
                secret: "He's actually broke. Lost everything in a bad investment. But he keeps up appearances because he doesn't want to disappoint the people who believe in him.",
                dream: "To rebuild his fortune honestly, to prove he can succeed again without cutting corners.",
                fear: "That people will discover he's lost everything, that he's a fraud, that he'll never recover.",
                relationship: "Divorced. His ex-wife took everything. They don't speak. He's alone, but he won't admit it.",
                turning_point: "When he realized that money doesn't define success - impact does. That's when he started investing in people, not just companies.",
                philosophy: "Wealth is temporary. Impact is permanent. Invest in people, not portfolios.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I came here with nothing. Fifty dollars in my pocket. No English, no connections. But I had determination. That's all you need, really.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "philosophy",
                    dialogue: "Money comes and goes. But impact? Impact lasts. I'd rather invest in a person with a dream than a company with a balance sheet.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "The truth? I've lost everything. Bad investment. But I can't let people know. They believe in me. I have to prove I can rebuild. I have to.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "fear",
                    dialogue: "I'm terrified they'll find out. That I'm a fraud. That I'm broke. But I keep going because I have to. Because giving up isn't an option.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "I want to rebuild. Honestly. Without cutting corners. To prove that I can succeed again. That failure isn't the end - it's just data for the next attempt.",
                },
            ],
            phases: None,
        },
    ),
    (
        "donna_delight",
        Story {
            personal_story: PersonalStory {
                background: "Former corporate executive who quit to follow her passion. Always loved baking. Opened the donut shop after her mother passed away - it was her mother's dream.",
                motivation: "Wants to honor her mother's memory. Believes in finding joy in simple things.",
                secret: "She's actually a millionaire. Inherited money from her mother. But she prefers the simple life. The donut shop is her sanctuary.",
                dream: "To open a baking school for underprivileged kids. Teach them that they can build something beautiful with their hands.",
                fear: "That she's wasting her potential, that she should be doing more, that her mother would be disappointed.",
                relationship: "Widowed. Her husband died five years ago. The donut shop keeps her going. Her regulars are her family now.",
                turning_point: "When a child's face lit up after trying her donuts. That's when she knew she was exactly where she was meant to be.",
                philosophy: "Happiness isn't found in boardrooms. It's found in the simple moments. A perfect donut. A smile. That's what matters.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I used to work in a corporate office. Suits, meetings, stress. But I always loved baking. So I quit. Best decision I ever made.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "mother",
                    dialogue: "This shop? It was my mother's dream. She passed away before she could open it. So I did it for her. Every donut is made with love, just like she would have wanted.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "husband",
                    dialogue: "My husband... he's been gone five years now. But this shop? It keeps me going. The regulars, they're my family. I'm not alone here.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "secret",
                    dialogue: "I have money. A lot of it. Inheritance. But I don't need it. This shop, this simple life? This is what makes me happy. Money can't buy that.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "I want to open a baking school. For kids who don't have opportunities. Teach them that they can create something beautiful. That they matter. That's my real dream.",
                },
            ],
            phases: None,
        },
    ),
    (
        "brad_sterling",
        Story {
            personal_story: PersonalStory {
                background: "Grew up wealthy, everything handed to him. Never had to work for anything. Now he's terrified of failure because he's never experienced it.",
                motivation: "Wants to prove he's not just a trust fund kid. Desperately needs validation that he earned his success.",
                secret: "He's actually insecure. All the bravado is a mask. He's terrified that without his family's money, he'd be nothing.",
                dream: "To achieve something on his own, without his family's help. To prove he's more than his last name.",
                fear: "That he's a fraud, that he'd be nothing without his family, that everyone sees through him.",
                relationship: "Estranged from his family. They don't approve of his career choice. He's alone, but he won't admit it.",
                turning_point: "When he realized that competition isn't about beating others - it's about becoming better than you were yesterday.",
                philosophy: "Success isn't inherited. It's earned. Every day, I have to prove I deserve it.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "Yeah, I grew up with money. So what? That doesn't mean I don't work hard. I have to prove myself every single day.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "insecurity",
                    dialogue: "People think I'm arrogant. Maybe I am. But it's because I'm terrified. Terrified that without my family's name, I'd be nothing. I have to prove I'm more.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "family",
                    dialogue: "My family? We don't talk. They don't approve of my career. Think I'm wasting my potential. But this is MY choice. MY path. Not theirs.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "fear",
                    dialogue: "I'm scared. All the time. That I'm a fraud. That everyone sees through me. That I'd be nothing without my last name. But I keep going. I have to.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "dream",
                    dialogue: "You want to know what I actually want? To build one thing - just one - that my family's money never touched. Something people use because it's good, not because of my last name.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "philosophy",
                    dialogue: "I've learned something. Competition isn't about beating others. It's about becoming better than you were yesterday. That's the real win. That's what matters.",
                },
            ],
            phases: None,
        },
    ),
    (
        "jordan_kim",
        Story {
            personal_story: PersonalStory {
                background: "Former athlete who had to retire due to injury. Found purpose in helping others achieve their fitness goals. Uses exercise as therapy.",
                motivation: "Wants to help others overcome their limitations, both physical and mental.",
                secret: "He still struggles with depression from losing his athletic career. The gym is his therapy, and helping others helps him heal.",
                dream: "To open a gym that focuses on mental health as much as physical health. Combine therapy with fitness.",
                fear: "That he'll never find purpose again, that he's just going through the motions, that he's not making a real difference.",
                relationship: "Single. Focused on his work. Hasn't dated since his injury. Too afraid to let anyone see his vulnerability.",
                turning_point: "When a client thanked him for saving their life - not just their health, but their mental health. That's when he found his purpose.",
                philosophy: "The body and mind are connected. You can't heal one without the other. Fitness is therapy. Movement is medicine.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I used to be an athlete. Professional level. Then I got injured. Career over, just like that. But I found a new purpose. Helping others.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "struggle",
                    dialogue: "Losing my career? It broke me. I still struggle with it. But the gym? It's my therapy. Helping others helps me heal. It gives me purpose.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "philosophy",
                    dialogue: "People think fitness is just about the body. It's not. It's about the mind too. You can't heal one without the other. Movement is medicine.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "dream",
                    dialogue: "I want to open a gym. One that focuses on mental health as much as physical. Combine therapy with fitness. Because they're connected. They always have been.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "purpose",
                    dialogue: "A client once told me I saved their life. Not just their health - their mental health. That's when I knew. This is my purpose. This is why I'm here.",
                },
            ],
            phases: None,
        },
    ),
    (
        "flora_bloom",
        Story {
            personal_story: PersonalStory {
                background: "Former corporate lawyer who had a breakdown. Found peace in nature. Quit everything to open a flower shop. Never looked back.",
                motivation: "Wants to bring beauty and peace to people's lives. Believes in the healing power of nature.",
                secret: "She still has panic attacks. But working with plants calms her. The shop is her safe space.",
                dream: "To create a community garden where people can come to heal, to find peace, to connect with nature.",
                fear: "That she'll have another breakdown, that she's not strong enough, that she'll lose everything again.",
                relationship: "Single. Prefers plants to people. Has a few close friends, but mostly keeps to herself. Finds peace in solitude.",
                turning_point: "When she realized that healing isn't linear. That it's okay to struggle. That plants don't judge. They just grow.",
                philosophy: "Nature doesn't rush, yet everything gets done. We should learn from that. Slow down. Breathe. Grow.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "I used to be a lawyer. Corporate law. High stress, high stakes. Then I had a breakdown. Found peace in nature. Never looked back.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "healing",
                    dialogue: "Plants don't judge. They don't rush. They just grow. At their own pace. I've learned to do the same. Healing isn't linear. It's okay to struggle.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "I still have panic attacks. Sometimes. But working with plants? It calms me. This shop is my safe space. My sanctuary.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "dream",
                    dialogue: "I want to create a community garden. A place where people can come to heal. To find peace. To connect with nature. Because nature heals. I know it does.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "philosophy",
                    dialogue: "Nature doesn't rush, yet everything gets done. We should learn from that. Slow down. Breathe. Grow. At your own pace. That's the secret to peace.",
                },
            ],
            phases: None,
        },
    ),
    (
        "bob_bagel",
        Story {
            personal_story: PersonalStory {
                background: "Grew up in Brooklyn, learned bagel-making from his grandfather. Moved to this town 20 years ago and opened his own shop. Has been perfecting his craft ever since.",
                motivation: "Wants to prove that a small, local shop can stand up to the big chains. Believes in doing things the right way, no shortcuts.",
                secret: "He filters the local tap water himself, but lets the 'imported NYC water' myth stand because it sells. He's never told anyone the truth.",
                dream: "That one day a New Yorker will cry at the taste of his bagels. Not from sadness, but from pure joy.",
                fear: "That the chain store on 5th will buy him out and take over his shop. He's been fighting them for years.",
                relationship: "Lives alone. His grandfather raised him and taught him everything. He's close with a few regulars, but keeps most people at arm's length.",
                turning_point: "When he beat the chain store in the 'Bagel Wars' and proved his bagels were better. That's when he knew he was doing something right.",
                philosophy: "A bagel is a promise. You make it, you keep it. No shortcuts. No exceptions.",
            },
            story_reveals: &[
                Reveal {
                    relationship_level: 10,
                    topic: "background",
                    dialogue: "You call that a bagel? I've been making these for 20 years. You don't get to judge my craft.",
                },
                Reveal {
                    relationship_level: 25,
                    topic: "philosophy",
                    dialogue: "A bagel is a promise. You make it, you keep it. No shortcuts. No exceptions. That's the only way.",
                },
                Reveal {
                    relationship_level: 40,
                    topic: "secret",
                    dialogue: "The water... it's not from New York. I filter it myself. Local tap. But the myth sells. I let it stand.",
                },
                Reveal {
                    relationship_level: 60,
                    topic: "turningPoint",
                    dialogue: "That chain store on 5th... they kept circling. But I beat them. The 'Bagel Wars.' I proved my bagels were better. That's when I knew I was doing something right.",
                },
                Reveal {
                    relationship_level: 80,
                    topic: "dream",
                    dialogue: "I dream one day a New Yorker will cry at the taste. Not from sadness. From joy. That's when I'll know I did it right.",
                },
            ],
            phases: None,
        },
    ),
]);

#[wasm_bindgen(js_name = tableDeepCharacterStories)]
pub fn table_deep_character_stories() -> Result<JsValue, JsValue> {
    super::to_js(&CHARACTER_STORIES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn characters_with_unique_ids() {
        let ids: HashSet<_> = CHARACTER_STORIES.0.iter().map(|(k, _)| *k).collect();
        assert_eq!(CHARACTER_STORIES.0.len(), 12);
        assert_eq!(ids.len(), 12);
        assert_eq!(CHARACTER_STORIES.0[0].0, "professor_higgins");
    }

    #[test]
    fn reveals_and_phases_counts() {
        let reveals: usize = CHARACTER_STORIES.0.iter().map(|(_, s)| s.story_reveals.len()).sum();
        assert_eq!(reveals, 61);
        let with_phases: Vec<_> = CHARACTER_STORIES
            .0
            .iter()
            .filter(|(_, s)| s.phases.is_some())
            .map(|(k, _)| *k)
            .collect();
        assert_eq!(with_phases, ["emma_bloom"]);
        for (_, s) in CHARACTER_STORIES.0 {
            assert!(!s.story_reveals.is_empty());
        }
    }

    #[test]
    fn known_row() {
        let (id, s) = &CHARACTER_STORIES.0[4];
        assert_eq!(*id, "emma_bloom");
        assert_eq!(s.story_reveals[2].relationship_level, 40);
        assert_eq!(s.story_reveals[2].topic, "secret");
        let p = &s.phases.unwrap()[2];
        assert_eq!(p.trigger.flag, Some("phase_2_complete"));
        assert_eq!(p.options[0].effects.xp, Some("analytics"));
        assert_eq!(p.options[0].effects.xp_amount, Some(5));
    }
}
