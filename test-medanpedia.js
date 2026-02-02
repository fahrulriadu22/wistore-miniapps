const fetch = require('node-fetch');

async function testMedanpedia() {
  try {
    const response = await fetch('http://localhost:54321/functions/v1/medanpedia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'services' })
    });
    
    const data = await response.json();
    console.log('Status:', data.status);
    console.log('Jumlah layanan:', data.data?.length || 0);
    
    // Filter hanya Instagram & TikTok
    const filtered = (data.data || []).filter(service => {
      const cat = service.category?.toLowerCase() || '';
      return cat.includes('instagram') || cat.includes('tiktok');
    });
    
    console.log('\nInstagram & TikTok saja:', filtered.length);
    console.log('\nContoh layanan:');
    filtered.slice(0, 5).forEach(s => {
      console.log(`- ${s.name} (${s.category}) - Rp${s.price}/1000`);
    });
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testMedanpedia();
