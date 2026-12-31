import { writeFile } from 'node:fs/promises';
import { Session } from 'node:inspector';

export type CpuProfileController = {
  stop: () => Promise<void>;
};

const postInspectorCommand = <T>(session: Session, method: string): Promise<T> =>
  new Promise((resolve, reject) => {
    session.post(method, (error, result) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(result as T);
    });
  });

export const startCpuProfile = async (outputPath: string): Promise<CpuProfileController> => {
  const session = new Session();
  session.connect();
  await postInspectorCommand(session, 'Profiler.enable');
  await postInspectorCommand(session, 'Profiler.start');
  return {
    stop: async () => {
      try {
        const result = await postInspectorCommand<{ profile: unknown }>(session, 'Profiler.stop');
        await writeFile(outputPath, JSON.stringify(result.profile));
      } finally {
        session.disconnect();
      }
    },
  };
};
