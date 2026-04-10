import express, { Request, Response } from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Supabase Client
const supabaseUrl = 'https://harjxrwtfpmjsfxbjbuu.supabase.co'; 
const supabaseKey = 'sb_publishable_vrCDEwh_dturxy4S7HfXGQ_tyENn6vI'; // Your SERVICE ROLE key// Use service role key for backend operations
const supabase = createClient(supabaseUrl, supabaseKey);

// Middleware
app.use(cors());
app.use(express.json());

interface BillItem {
  name: string;
  price: number;
  quantity: number;
}

// Billing API Endpoint
app.post('/api/generate-bill', async (req: Request, res: Response) => {
  try {
    const { items } = req.body as { items: BillItem[] };

    if (!items || items.length === 0) {
      return res.status(400).json({ error: "No items provided" });
    }

    // 1. Process Calculations
    let subtotal = 0;
    const processedItems = items.map(item => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;
      return { ...item, total: itemTotal };
    });

    const taxRate = 0.18; // 18% GST
    const taxAmount = subtotal * taxRate;
    const grandTotal = subtotal + taxAmount;
    const invoiceNumber = `INV-${Math.floor(100000 + Math.random() * 900000)}`;

    // 2. Save to `invoices` table
    const { data: invoiceData, error: invoiceError } = await supabase
      .from('invoices')
      .insert({
        invoice_number: invoiceNumber,
        subtotal: subtotal,
        tax_rate: "18%",
        tax_amount: Number(taxAmount.toFixed(2)),
        grand_total: Number(grandTotal.toFixed(2))
      })
      .select('id')
      .single();

    if (invoiceError) throw new Error(`Invoice Error: ${invoiceError.message}`);

    // 3. Save to `invoice_items` table
    const itemsToInsert = processedItems.map(item => ({
      invoice_id: invoiceData.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      total: item.total
    }));

    const { error: itemsError } = await supabase
      .from('invoice_items')
      .insert(itemsToInsert);

    if (itemsError) throw new Error(`Items Error: ${itemsError.message}`);

    // 4. Return the structured response
    const billResponse = {
      invoiceId: invoiceNumber,
      timestamp: new Date().toISOString(),
      items: processedItems,
      summary: {
        subtotal: subtotal,
        taxRate: "18%",
        taxAmount: Number(taxAmount.toFixed(2)),
        grandTotal: Number(grandTotal.toFixed(2))
      }
    };

    res.status(200).json(billResponse);

  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});