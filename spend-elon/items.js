/* What is for sale. price: whole US dollars. img: a file in img/. scene: true fills the plate with the photo.
   dark: true brightens a black product and gives it a thin light edge, so it shows on the green plate. */
const NET_WORTH = 974838804000; // Forbes real-time list, 24 December 2026

/* the five things shown in the opening, cheapest first */
const LINEUP = ['water', 'sneakers', 'rolex', 'bugatti', 'apollo'];

/* prices with a public source: Mona Lisa = its 1962 valuation ($100 million) in today's money; Celtics = 2025 sale;
   Twitter = Musk's 2022 purchase; ISS = Wikipedia's programme cost; Apollo = Planetary Society, in 2025 dollars */
const SHELVES = [
  {
    title: 'Under $100',
    items: [
      { id: 'water', name: 'Bottle of water', price: 1, img: 'water.png' },
      { id: 'chocolate', name: 'Chocolate bar', price: 2, img: 'chocolate.png', dark: true },
      { id: 'croissant', name: 'Croissant', price: 3, img: 'croissant.png' },
      { id: 'icecream', name: 'Ice cream cone', price: 4, img: 'icecream.png' },
      { id: 'coffee', name: 'Cappuccino', price: 5, img: 'coffee.png' },
      { id: 'bigmac', name: 'Big Mac', price: 6, img: 'bigmac.png' },
      { id: 'doner', name: 'Döner kebab', price: 10, img: 'doner.png' },
      { id: 'book', name: 'Paperback book', price: 12, img: 'book.png' },
      { id: 'rubik', name: 'Rubik’s Cube', price: 15, img: 'rubik.png' },
      { id: 'pizza', name: 'Pizza Margherita', price: 18, img: 'pizza.png' },
      { id: 'tshirt', name: 'Tie-dye T-shirt', price: 25, img: 'tshirt.png' },
      { id: 'vinyl', name: 'Vinyl record', price: 30, img: 'vinyl.png', dark: true },
      { id: 'football', name: 'Football', price: 40, img: 'football.png' },
      { id: 'chess', name: 'Chess set', price: 60, img: 'chess.png' },
      { id: 'sneakers', name: 'Converse sneakers', price: 65, img: 'sneakers.png' },
    ],
  },
  {
    title: 'Under $10,000',
    items: [
      { id: 'skateboard', name: 'Skateboard', price: 120, img: 'skateboard.png', dark: true },
      { id: 'keyboard', name: 'Mechanical keyboard', price: 150, img: 'keyboard.png' },
      { id: 'sunglasses', name: 'Ray-Ban Wayfarer', price: 170, img: 'sunglasses.png', dark: true },
      { id: 'airpods', name: 'AirPods', price: 179, img: 'airpods.png' },
      { id: 'guitar', name: 'Acoustic guitar', price: 400, img: 'guitar.png' },
      { id: 'ps5', name: 'PlayStation 5', price: 550, img: 'ps5.png' },
      { id: 'telescope', name: 'Telescope', price: 600, img: 'telescope.png', dark: true },
      { id: 'strat', name: 'Fender Stratocaster', price: 900, img: 'strat.png' },
      { id: 'iphone', name: 'iPhone 17 Pro Max', price: 1_199, img: 'iphone.png' },
      { id: 'tv', name: 'Big TV', price: 1_500, img: 'tv.png', dark: true },
      { id: 'espresso', name: 'Espresso machine', price: 1_900, img: 'espresso.jpg', scene: true },
      { id: 'drone', name: 'DJI camera drone', price: 2_200, img: 'drone.png' },
      { id: 'macbook', name: 'MacBook Pro', price: 2_499, img: 'macbook.png', dark: true },
      { id: 'vespa', name: 'Vespa', price: 7_000, img: 'vespa.png' },
      { id: 'bicycle', name: 'Carbon road bike', price: 8_500, img: 'bicycle.png', dark: true },
      { id: 'leica', name: 'Leica M11 camera', price: 9_500, img: 'leica.png', dark: true },
    ],
  },
  {
    title: 'Under $1 million',
    items: [
      { id: 'rolex', name: 'Rolex Submariner', price: 10_000, img: 'rolex.png' },
      { id: 'harley', name: 'Harley-Davidson Sportster', price: 12_000, img: 'harley.png', dark: true },
      { id: 'horse', name: 'Arabian horse', price: 15_000, img: 'horse.png' },
      { id: 'model3', name: 'Tesla Model 3', price: 40_000, img: 'model3.png' },
      { id: 'balloon', name: 'Hot air balloon', price: 50_000, img: 'balloon.png' },
      { id: 'camper', name: 'Volkswagen camper van', price: 60_000, img: 'camper.png' },
      { id: 'cybertruck', name: 'Tesla Cybertruck', price: 80_000, img: 'cybertruck.png' },
      { id: 'porsche', name: 'Porsche 911', price: 150_000, img: 'porsche.png' },
      { id: 'bus', name: 'School bus', price: 160_000, img: 'bus.png' },
      { id: 'piano', name: 'Steinway grand piano', price: 200_000, img: 'piano.png', dark: true },
      { id: 'ferrari', name: 'Ferrari 296 GTB', price: 350_000, img: 'ferrari.png' },
      { id: 'house', name: 'Family house', price: 420_000, img: 'house.jpg', scene: true },
      { id: 'phantom', name: 'Rolls-Royce Phantom', price: 550_000, img: 'phantom.png' },
      { id: 'firetruck', name: 'Fire engine', price: 600_000, img: 'firetruck.png' },
      { id: 'lambo', name: 'Lamborghini Aventador S', price: 610_000, img: 'lambo.png' },
    ],
  },
  {
    title: 'Under $1 billion',
    items: [
      { id: 'gold', name: 'Gold bar, 12.4 kg', price: 1_430_000, img: 'gold.png' },
      { id: 'bugatti', name: 'Bugatti Chiron', price: 3_300_000, img: 'bugatti.png' },
      { id: 'helicopter', name: 'Airbus H125 helicopter', price: 4_000_000, img: 'helicopter.jpg', scene: true },
      { id: 'f1', name: 'Ferrari Formula 1 car', price: 15_000_000, img: 'f1.png' },
      { id: 'island', name: 'Private island', price: 20_000_000, img: 'island.jpg', scene: true },
      { id: 'trex', name: 'Stan the T. rex', price: 31_800_000, img: 'trex.jpg', scene: true },
      { id: 'gulfstream', name: 'Gulfstream G650 jet', price: 70_000_000, img: 'gulfstream.png' },
      { id: 'falcon9', name: 'Falcon 9 rocket launch', price: 74_000_000, img: 'falcon9.jpg', scene: true },
      { id: 'f35', name: 'F-35 fighter jet', price: 83_000_000, img: 'f35.png' },
      { id: 'b747', name: 'Boeing 747-8', price: 418_000_000, img: 'b747.png' },
      { id: 'a380', name: 'Airbus A380', price: 445_000_000, img: 'a380.png' },
      { id: 'yacht', name: 'Azzam, a 180 m superyacht', price: 600_000_000, img: 'yacht.jpg', scene: true },
    ],
  },
  {
    title: '$1 billion and up',
    items: [
      { id: 'monalisa', name: 'Mona Lisa', price: 1_000_000_000, img: 'monalisa.jpg' },
      { id: 'burj', name: 'Burj Khalifa', price: 1_500_000_000, img: 'burj.jpg', scene: true },
      { id: 'shuttle', name: 'Space Shuttle', price: 1_700_000_000, img: 'shuttle.jpg', scene: true },
      { id: 'icon', name: 'Icon of the Seas cruise ship', price: 2_000_000_000, img: 'icon.jpg', scene: true },
      { id: 'sphere', name: 'The Sphere, Las Vegas', price: 2_300_000_000, img: 'sphere.jpg', scene: true },
      { id: 'celtics', name: 'Boston Celtics', price: 6_100_000_000, img: 'celtics.jpg', scene: true },
      { id: 'carrier', name: 'USS Gerald R. Ford aircraft carrier', price: 13_000_000_000, img: 'carrier.jpg', scene: true },
      { id: 'twitter', name: 'Twitter', price: 44_000_000_000, img: 'twitter.jpg', scene: true },
      { id: 'iss', name: 'International Space Station', price: 150_000_000_000, img: 'iss.jpg', scene: true },
      { id: 'apollo', name: 'The Apollo Moon programme', price: 309_000_000_000, img: 'apollo.jpg', scene: true },
    ],
  },
];
