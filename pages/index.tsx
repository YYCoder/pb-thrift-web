import React, { useEffect, useRef, useState } from 'react';
import { ToastContainer } from 'react-toastify';
import { Box } from 'rebass';
import { ChangeOptions, PageHeader, PageMain } from '../shared/components';
import { protobuf, thrift } from '../shared/consts/idl-example';
import { Task, TaskType } from '../shared/types';

function HomePage() {
    const [taskType, setTaskType] = useState<TaskType>(TaskType.PROTO2THRIFT);
    const [isError, setIsError] = useState<boolean>(false);
    const [raw, setRaw] = useState<string>('');
    const [transformed, setTransformed] = useState<string>('');
    const optionRef = useRef<ChangeOptions>(null);
    const timerRef = useRef<any>(null);
    const wasmRef = useRef<any>(null);
    const wasmInitPromiseRef = useRef<Promise<void> | null>(null);

    useEffect(() => {
        initWASM();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadWASM = async (retryCount: number = 0): Promise<void> => {
        if (wasmRef.current && !wasmRef.current.exited && window.transform) {
            return;
        }
        try {
            if (typeof Go === 'undefined') {
                throw new Error('Go WASM runtime (wasm_exec.js) not loaded yet');
            }
            const go = new Go(); // Defined in wasm_exec.js
            const WASM_URL = '/pb-thrift.wasm';
            let wasm: WebAssembly.WebAssemblyInstantiatedSource;
            if ('instantiateStreaming' in WebAssembly) {
                try {
                    wasm = await WebAssembly.instantiateStreaming(
                        fetch(WASM_URL),
                        go.importObject
                    );
                } catch {
                    const resp = await fetch(WASM_URL);
                    const bytes = await resp.arrayBuffer();
                    wasm = await WebAssembly.instantiate(
                        bytes,
                        go.importObject
                    );
                }
            } else {
                const resp = await fetch(WASM_URL);
                const bytes = await resp.arrayBuffer();
                wasm = await WebAssembly.instantiate(bytes, go.importObject);
            }
            wasmRef.current = go;
            go.run(wasm.instance);
        } catch (e) {
            console.error('Instantiate wasm failed, error:', e);
            if (retryCount < 5) {
                await new Promise((resolve) => setTimeout(resolve, 500));
                return loadWASM(retryCount + 1);
            }
            throw e;
        }
    };

    const initWASM = (): Promise<void> => {
        if (wasmRef.current && !wasmRef.current.exited && window.transform) {
            return Promise.resolve();
        }
        if (!wasmInitPromiseRef.current) {
            wasmInitPromiseRef.current = loadWASM().finally(() => {
                wasmInitPromiseRef.current = null;
            });
        }
        return wasmInitPromiseRef.current;
    };

    const handleOptsChange = (opts: ChangeOptions) => {
        optionRef.current = opts;
        if (raw) transform(raw);
    };
    const handleClickExample = () => {
        let raw = '';
        if (taskType === TaskType.PROTO2THRIFT) {
            raw = protobuf;
        } else {
            raw = thrift;
        }
        setRaw(raw);
        if (raw) transform(raw);
    };
    const handleValChange = (val: string) => {
        clearTimeout(timerRef.current);
        setRaw(val);

        if (!val) {
            setIsError(false);
            setTransformed('');
        } else {
            timerRef.current = setTimeout(() => {
                transform(val);
            }, 300);
        }
    };
    const handleSwap = () => {
        if (taskType === TaskType.PROTO2THRIFT) {
            setTaskType(TaskType.THRIFT2PROTO);
        } else {
            setTaskType(TaskType.PROTO2THRIFT);
        }
    };
    const transform = async (content: string) => {
        const { pbSyntax, nameCase, fieldCase, useSpaceIndent, indentSpace } =
            optionRef.current ?? {};

        try {
            if (
                !window.transform ||
                !wasmRef.current ||
                wasmRef.current.exited
            ) {
                await initWASM();
            }

            if (!window.transform) {
                throw new Error('WASM engine is not ready yet, please try again');
            }

            let task = Task.PROTO2THRIFT;
            if (taskType === TaskType.THRIFT2PROTO) {
                task = Task.THRIFT2PROTO;
            }

            const result = window.transform({
                rawContent: content,
                useSpaceIndent: useSpaceIndent,
                indentSpace: `${indentSpace}`,
                fieldCase: fieldCase,
                nameCase: nameCase,
                task: task,
                syntax: pbSyntax
            });

            if (!result) {
                throw new Error('WASM transform returned an empty result');
            }
            const { msg, res } = result;

            if (msg) {
                setTransformed(msg);
                setIsError(true);
                return;
            }
            setTransformed(res);
            setIsError(false);
        } catch (e: any) {
            console.error(e);
            setTransformed(
                `Transform failed: ${e?.message || 'unexpected WASM error'}`
            );
            setIsError(true);
        }
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                transition: 'background .2s ease'
            }}
            px={2}
            py={2}
            bg="background"
        >
            <PageHeader
                onChange={handleOptsChange}
                onClickExample={handleClickExample}
            />
            <PageMain
                raw={raw}
                transformed={transformed}
                taskType={taskType}
                isError={isError}
                onSwap={handleSwap}
                onChange={handleValChange}
            />
            <ToastContainer />
        </Box>
    );
}

export default HomePage;
