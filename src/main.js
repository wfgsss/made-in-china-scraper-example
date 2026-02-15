/**
 * Example: Scrape Made-in-China.com search results locally (no Apify platform needed).
 * Uses CheerioCrawler-style parsing with direct HTTP requests.
 */
const https = require('https');
const cheerio = require('cheerio');

const SEARCH_URL = 'https://www.made-in-china.com/products-search/hot-china-products';

function fetch(url) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            headers: {
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, body: data }));
        });
        req.on('error', reject);
        req.setTimeout(15000, () => { req.destroy(); reject(new Error('timeout')); });
    });
}

function extractProducts($, keyword) {
    const products = [];

    $('h2.product-name').each((i, el) => {
        const $nameLink = $(el).find('a').first();
        const productName = ($nameLink.attr('title') || $nameLink.text() || '').replace(/<[^>]+>/g, '').trim();
        const productUrl = $nameLink.attr('href') || '';
        if (!productName) return;

        const $card = $(el).closest('.detail').parent();

        // Price
        const $price = $card.find('.price-new .price, .price-new strong.price');
        let price = '';
        if ($price.length) {
            const spans = $price.find('span');
            if (spans.length >= 2) {
                price = `US$${$(spans[0]).text().trim()}-${$(spans[1]).text().trim()}`;
            } else {
                price = $price.text().trim();
            }
        }

        // MOQ
        const $moq = $card.find('.moq-new');
        let moq = '';
        if ($moq.length) {
            moq = $moq.find('.attribute span').first().text().trim() || $moq.text().replace(/\(MOQ\)/i, '').trim();
        }

        // Supplier
        const $company = $card.find('.compnay-name').first();
        const supplierName = ($company.attr('title') || $company.text() || '').trim();
        const supplierUrl = $company.attr('href') || '';

        // Supplier location
        const $address = $card.find('.compas-info, .address-info');
        const supplierLocation = $address.text().trim();

        // Business type
        const $bizType = $card.find('.business-type-info');
        const businessType = $bizType.text().trim();

        // Image
        const $img = $card.find('img[data-original]').first();
        let imageUrl = $img.attr('data-original') || '';
        if (imageUrl && !imageUrl.startsWith('http')) {
            imageUrl = `https:${imageUrl}`;
        }

        products.push({
            productName: productName.substring(0, 120),
            productUrl,
            price,
            moq,
            supplierName,
            supplierUrl,
            supplierLocation,
            businessType,
            imageUrl,
            searchKeyword: keyword,
            position: i + 1,
        });
    });

    return products;
}

async function main() {
    const keyword = process.argv[2] || 'bluetooth speaker';
    const slug = keyword.replace(/\s+/g, '_');
    const url = `${SEARCH_URL}/${slug}.html`;

    console.log(`Searching Made-in-China.com for: "${keyword}"`);
    console.log(`URL: ${url}\n`);

    const { status, body } = await fetch(url);
    console.log(`HTTP ${status} | ${(body.length / 1024).toFixed(0)}KB\n`);

    if (body.includes('fcaptcha') || body.includes('captcha.vemic.com')) {
        console.log('⚠️ Captcha detected — try again later or use Apify platform with proxies.');
        console.log('👉 https://apify.com/jungle_intertwining/made-in-china-scraper');
        return;
    }

    const $ = cheerio.load(body);
    const products = extractProducts($, keyword);

    console.log(`Found ${products.length} products:\n`);
    products.slice(0, 10).forEach((p, i) => {
        console.log(`${i + 1}. ${p.productName}`);
        if (p.price) console.log(`   💰 Price: ${p.price}`);
        if (p.moq) console.log(`   📦 MOQ: ${p.moq}`);
        if (p.supplierName) console.log(`   🏭 Supplier: ${p.supplierName}`);
        if (p.supplierLocation) console.log(`   📍 Location: ${p.supplierLocation}`);
        console.log('');
    });

    if (products.length > 10) {
        console.log(`... and ${products.length - 10} more products\n`);
    }

    console.log('✅ Done! For production use with proxies and pagination:');
    console.log('👉 https://apify.com/jungle_intertwining/made-in-china-scraper');
}

main().catch(e => { console.error('❌ Error:', e.message); process.exit(1); });
