import QRCode from 'qrcode';

export function getTableQRCodeTargetUrl(maBan: number) {
    const baseUrl = (process.env.USER_APP_URL || 'http://localhost:3002').replace(/\/+$/, '');
    return `${baseUrl}/menu?table=${maBan}`;
}

export async function generateTableQRCode(maBan: number) {
    try {
        return await QRCode.toDataURL(getTableQRCodeTargetUrl(maBan), {
            errorCorrectionLevel: 'H',
            margin: 2,
            width: 300,
        });
    } catch (error) {
        throw new Error(`Khong the tao ma QR cho ban ${maBan}: ${String(error)}`);
    }
}