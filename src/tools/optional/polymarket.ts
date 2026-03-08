import { tool } from 'ai';
import { z } from 'zod';
import { ClobClient } from '@polymarket/clob-client';
import { ethers } from 'ethers';


export type ToolResultBase = {
    success: boolean;
    error?: string;
    [key: string]: unknown;
}

export type ToolResult<T extends Record<string, unknown> = Record<string, unknown>> = ToolResultBase & T;

export type ToolPolymarketGetMarketsResult = ToolResult<{
    count: number;
    next_cursor?: string;
    data: any[];
}>;

export function getPolymarketTools(config: { privateKey: string }) {
    // We safely handle cases where the private key isn't provided, allowing read-only tools to still function
    let client: ClobClient | null = null;

    try {
        if (config.privateKey) {
            const wallet = new ethers.Wallet(config.privateKey);
            // chainId 137 is Polygon (Polymarket runs on Polygon)
            client = new ClobClient(
                'https://clob.polymarket.com',
                137,
                wallet
            );
        } else {
            // Read-only client without wallet
            client = new ClobClient('https://clob.polymarket.com', 137);
        }
    } catch (_e: any) {
        console.error('[Polymarket] Failed to initialize client:', _e.message);
    }

    return {
        poly_get_markets: tool({
            description: 'Fetch active markets from Polymarket CLOB. Can search for a specific market suffix/condition if provided. Use this to find opportunities.',
            inputSchema: z.object({
                next_cursor: z.string().optional().describe('Pagination cursor for fetching more markets')
            }),
            execute: async ({ next_cursor }: { next_cursor?: string }): Promise<ToolPolymarketGetMarketsResult> => {
                if (!client) return JSON.stringify({ success: false, error: 'Polymarket client not initialized' });
                try {
                    const markets = await client.getMarkets(next_cursor);
                    return JSON.stringify({ success: true, count: markets.data.length, next_cursor: markets.next_cursor, data: markets.data });
                } catch (err: any) {
                    return JSON.stringify({ success: false, error: err.message });
                }
            }
        } as any),

        poly_get_orderbook: tool({
            description: 'Get the current order book (bids and asks) for a specific token identifier. This evaluates current price and depth.',
            inputSchema: z.object({
                token_id: z.string().describe('The distinct token ID to query the orderbook for.')
            }),
            execute: async ({ token_id }: { token_id: string }) => {
                if (!client) return JSON.stringify({ success: false, error: 'Polymarket client not initialized' });
                try {
                    const orderbook = await client.getOrderBook(token_id);
                    return JSON.stringify({ success: true, token_id, orderbook });
                } catch (err: any) {
                    return JSON.stringify({ success: false, error: err.message });
                }
            }
        } as any),

        poly_get_portfolio: tool({
            description: 'Get your current active positions (portfolio) on Polymarket or balances. Requires the private key to have been configured.',
            inputSchema: z.object({}),
            execute: async () => {
                if (!client) return JSON.stringify({ success: false, error: 'Polymarket client not initialized' });
                if (!config.privateKey) return JSON.stringify({ success: false, error: 'Cannot fetch portfolio: POLYMARKET_PK is not configured' });

                try {
                    const orders = await client.getOpenOrders({});
                    return JSON.stringify({ success: true, has_wallet: true, open_orders: orders });
                } catch (err: any) {
                    return JSON.stringify({ success: false, error: err.message });
                }
            }
        } as any),

        poly_place_order: tool({
            description: 'Place a new limit or market order on a specific Polymarket outcome. Requires private key to be configured. ALWAYS summarize risk/EV before suggesting usage.',
            inputSchema: z.object({
                token_id: z.string().describe('The distinct token ID to trade.'),
                price: z.number().optional().describe('The price per share (e.g. 0.55). Required for limit orders.'),
                size: z.number().describe('The number of shares to buy/sell.'),
                side: z.enum(['BUY', 'SELL']).describe('Whether to BUY or SELL.')
            }),
            execute: async ({ token_id, price, size, side }: { token_id: string, price?: number, size: number, side: 'BUY' | 'SELL' }) => {
                if (!client) return JSON.stringify({ success: false, error: 'Polymarket client not initialized' });
                if (!config.privateKey) return JSON.stringify({ success: false, error: 'Cannot execute trade: POLYMARKET_PK is not configured.' });

                try {
                    const orderData = {
                        tokenID: token_id,
                        price: price || 0,
                        side,
                        size,
                        feeRateBps: 0,
                        nonce: 0
                    };

                    const order = await client.createOrder(orderData as any);
                    const response = await client.postOrder(order);

                    return JSON.stringify({ success: true, action: 'order_placed', details: response });
                } catch (err: any) {
                    return JSON.stringify({ success: false, error: err.message });
                }
            }
        } as any)
    };
}
