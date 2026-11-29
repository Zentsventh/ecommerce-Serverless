<?php

declare(strict_types=1);

namespace App\Mail;

use App\Models\Pedido;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Symfony\Component\Mime\Part\DataPart;
use Symfony\Component\Mime\Part\File;

class OrderCreated extends Mailable
{
    use Queueable, SerializesModels;

    public $pedido;
    public $pdfContent;

    public function __construct(Pedido $pedido, $pdfContent = null)
    {
        $this->pedido = $pedido;
        $this->pdfContent = $pdfContent;
    }

    public function build(): static
    {
        $this->withSymfonyMessage(function ($message): void {
            $logoPath = public_path('images/logo-kimura-blanco.png');

            if (is_file($logoPath)) {
                $message->getSymfonyMessage()->addPart(
                    (new DataPart(new File($logoPath), 'logo-kimora.png', 'image/png'))
                        ->asInline()
                        ->setContentId('kimora-logo-mono@kimora.local')
                );
            }
        });

        return $this;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Confirmación de pedido #' . $this->pedido->codigo . ' - KIMORA',
        );
    }

    public function content(): Content
    {
        return new Content(view: 'emails.order_created');
    }

    public function attachments(): array
    {
        if (! $this->pdfContent) {
            return [];
        }

        return [
            \Illuminate\Mail\Mailables\Attachment::fromData(
                fn () => $this->pdfContent,
                'Resumen-' . $this->pedido->codigo . '.pdf'
            )->withMime('application/pdf'),
        ];
    }
}
