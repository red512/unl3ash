import express, { Request, Response } from 'express';
import { S3 } from '@aws-sdk/client-s3';
import { env } from "process";

const app = express();
const port =  env.PORT || 3000;

const s3 = new S3();

const bucketName = env.BUCKET_NAME

if (!bucketName) {
    throw new Error("[Error] No bucket name was given")
}

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});

app.get('/readyz', (_req: Request, res: Response) => {
  res.status(200).send('ok');
});

app.get('/check-file', async (req: Request, res: Response) => {
  const fileName = req.query.fileName as string;

  if (!fileName) {
    return res.status(400).send('Please provide a file name.');
  }

  const params = {
    Bucket: bucketName,
    Key: fileName,
  };

  try {
    await s3.headObject(params);
    res.status(200).send(`The file "${fileName}" exists in the bucket.`);
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'NotFound') {
      res.status(404).send(`The file "${fileName}" does not exist in the bucket.`);
    } else {
      const err = error as Record<string, unknown>;
      console.log(`[Error]: ${err?.name || 'Unknown'} - ${err?.message || String(error)}`);
      if (err?.$metadata) console.log(`[Error metadata]:`, JSON.stringify(err.$metadata));
      res.status(500).send('An error occurred while checking the file.');
    }
  }
});

const server = app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});

